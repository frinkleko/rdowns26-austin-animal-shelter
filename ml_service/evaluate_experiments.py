import argparse
import os
from dataclasses import dataclass
from typing import Callable, Dict, List, Optional

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder, OneHotEncoder

try:
    from imblearn.over_sampling import SMOTE
    from imblearn.pipeline import Pipeline as ImbPipeline

    HAS_IMBLEARN = True
except Exception:
    HAS_IMBLEARN = False


PROCESSED_DATA_PATH = "processed_data.csv"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))


@dataclass
class EvalConfig:
    test_size: float = 0.2
    random_state: int = 42


@dataclass
class ModelSpec:
    name: str
    builder: Callable[[ColumnTransformer, EvalConfig], Pipeline]
    requires_smote: bool = False


def load_data(path: str) -> pd.DataFrame:
    if not os.path.exists(path):
        raise FileNotFoundError(f"Missing dataset: {path}. Run process_data.py first.")

    df = pd.read_csv(path)
    df = df.dropna(subset=["Target_Outcome"]).copy()

    feature_cols = [
        "Intake_Animal_Type",
        "Intake_Age_upon_Intake",
        "Intake_Sex_upon_Intake",
        "Intake_Breed",
        "Intake_Color",
        "Intake_Intake_Condition",
    ]

    missing_cols = [c for c in feature_cols + ["Target_Outcome"] if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}")

    # Keep only the major classes used in report-style evaluation
    keep_targets = {"Adoption", "Euthanasia", "Return to Owner", "Transfer", "Other"}
    df = df[df["Target_Outcome"].isin(keep_targets)].copy()

    return df[feature_cols + ["Target_Outcome"]]


def build_preprocessor(feature_cols: List[str]) -> ColumnTransformer:
    cat_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore")),
        ]
    )
    return ColumnTransformer(transformers=[("cat", cat_pipe, feature_cols)])


def build_dummy(preprocessor: ColumnTransformer, _: EvalConfig) -> Pipeline:
    return Pipeline(
        steps=[
            ("prep", preprocessor),
            ("clf", DummyClassifier(strategy="most_frequent")),
        ]
    )


def build_logreg(preprocessor: ColumnTransformer, cfg: EvalConfig) -> Pipeline:
    return Pipeline(
        steps=[
            ("prep", preprocessor),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    random_state=cfg.random_state,
                    multi_class="auto",
                ),
            ),
        ]
    )


def build_rf(preprocessor: ColumnTransformer, cfg: EvalConfig) -> Pipeline:
    return Pipeline(
        steps=[
            ("prep", preprocessor),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=300,
                    max_depth=24,
                    min_samples_leaf=4,
                    max_features="sqrt",
                    n_jobs=-1,
                    random_state=cfg.random_state,
                ),
            ),
        ]
    )


def build_rf_weighted(preprocessor: ColumnTransformer, cfg: EvalConfig) -> Pipeline:
    return Pipeline(
        steps=[
            ("prep", preprocessor),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=300,
                    max_depth=24,
                    min_samples_leaf=4,
                    max_features="sqrt",
                    class_weight="balanced",
                    n_jobs=-1,
                    random_state=cfg.random_state,
                ),
            ),
        ]
    )


def build_rf_smote(preprocessor: ColumnTransformer, cfg: EvalConfig) -> Pipeline:
    if not HAS_IMBLEARN:
        raise RuntimeError("imblearn is required for SMOTE models. Install imbalanced-learn.")

    return ImbPipeline(
        steps=[
            ("prep", preprocessor),
            ("smote", SMOTE(random_state=cfg.random_state)),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=300,
                    max_depth=24,
                    min_samples_leaf=4,
                    max_features="sqrt",
                    n_jobs=-1,
                    random_state=cfg.random_state,
                ),
            ),
        ]
    )


def build_rf_weighted_smote(preprocessor: ColumnTransformer, cfg: EvalConfig) -> Pipeline:
    if not HAS_IMBLEARN:
        raise RuntimeError("imblearn is required for SMOTE models. Install imbalanced-learn.")

    return ImbPipeline(
        steps=[
            ("prep", preprocessor),
            ("smote", SMOTE(random_state=cfg.random_state)),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=300,
                    max_depth=24,
                    min_samples_leaf=4,
                    max_features="sqrt",
                    class_weight="balanced",
                    n_jobs=-1,
                    random_state=cfg.random_state,
                ),
            ),
        ]
    )


def evaluate_one(
    model: Pipeline,
    model_name: str,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: np.ndarray,
    y_test: np.ndarray,
    le: LabelEncoder,
) -> Dict[str, float]:
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)

    macro_f1 = f1_score(y_test, y_pred, average="macro", zero_division=0)
    weighted_f1 = f1_score(y_test, y_pred, average="weighted", zero_division=0)

    euth_recall: Optional[float] = np.nan
    if "Euthanasia" in le.classes_:
        euth_idx = int(np.where(le.classes_ == "Euthanasia")[0][0])
        euth_recall = recall_score(y_test, y_pred, labels=[euth_idx], average="macro", zero_division=0)

    auc_roc = np.nan
    if hasattr(model, "predict_proba"):
        try:
            y_proba = model.predict_proba(X_test)
            auc_roc = roc_auc_score(y_test, y_proba, multi_class="ovr", average="macro")
        except Exception:
            auc_roc = np.nan

    return {
        "Model": model_name,
        "Macro-F1": round(float(macro_f1), 4),
        "Weighted-F1": round(float(weighted_f1), 4),
        "Euthanasia Recall": round(float(euth_recall), 4) if not pd.isna(euth_recall) else np.nan,
        "AUC-ROC": round(float(auc_roc), 4) if not pd.isna(auc_roc) else np.nan,
    }


def to_latex_table(df: pd.DataFrame) -> str:
    lines = []
    lines.append("\\begin{tabular}{lcccc}")
    lines.append("\\toprule")
    lines.append("\\textbf{Model} & \\textbf{Macro-F1} & \\textbf{Weighted-F1} & \\textbf{Euthanasia Recall} & \\textbf{AUC-ROC} \\\\")
    lines.append("\\midrule")

    for _, row in df.iterrows():
        lines.append(
            f"{row['Model']} & {row['Macro-F1']:.2f} & {row['Weighted-F1']:.2f} & {row['Euthanasia Recall']:.2f} & {row['AUC-ROC']:.2f} \\\\"  # noqa: E501
        )

    lines.append("\\bottomrule")
    lines.append("\\end{tabular}")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Run E1/E2 experiment evaluation.")
    parser.add_argument("--data", default=PROCESSED_DATA_PATH, help="Path to processed_data.csv")
    parser.add_argument(
        "--outdir",
        default=BASE_DIR,
        help="Directory to save result files (default: ml_service folder)",
    )
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    cfg = EvalConfig(test_size=args.test_size, random_state=args.seed)

    df = load_data(args.data)
    X = df.drop(columns=["Target_Outcome"])

    le = LabelEncoder()
    y = le.fit_transform(df["Target_Outcome"].astype(str))

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=cfg.test_size,
        random_state=cfg.random_state,
        stratify=y,
    )

    preprocessor = build_preprocessor(list(X.columns))

    specs = [
        ModelSpec("Zero-Rule", build_dummy),
        ModelSpec("Logistic Regression", build_logreg),
        ModelSpec("Random Forest (no imbalance handling)", build_rf),
        ModelSpec("Random Forest + class weights", build_rf_weighted),
        ModelSpec("Random Forest + SMOTE", build_rf_smote, requires_smote=True),
        ModelSpec("Random Forest + both (ours)", build_rf_weighted_smote, requires_smote=True),
    ]

    results = []
    skipped = []
    for spec in specs:
        if spec.requires_smote and not HAS_IMBLEARN:
            skipped.append(spec.name)
            continue
        model = spec.builder(preprocessor, cfg)
        row = evaluate_one(model, spec.name, X_train, X_test, y_train, y_test, le)
        results.append(row)

    if not results:
        raise RuntimeError("No models were evaluated.")

    os.makedirs(args.outdir, exist_ok=True)
    result_df = pd.DataFrame(results)

    csv_path = os.path.join(args.outdir, "e1_e2_results.csv")
    tex_path = os.path.join(args.outdir, "e1_e2_results_table.tex")

    result_df.to_csv(csv_path, index=False)
    with open(tex_path, "w", encoding="utf-8") as f:
        f.write(to_latex_table(result_df))

    print("\n=== Classes ===")
    print(list(le.classes_))

    print("\n=== E1/E2 Results ===")
    print(result_df.to_string(index=False))

    if skipped:
        print("\nSkipped models (missing dependency):")
        for m in skipped:
            print(f"- {m}")
        print("Install with: pip install imbalanced-learn")

    print(f"\nSaved CSV: {csv_path}")
    print(f"Saved LaTeX: {tex_path}")


if __name__ == "__main__":
    main()
