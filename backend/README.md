# Backend
This directory contains the Node.js Express API.

## Setup
1. `npm install`
2. `npm run dev`

## LLM Adoption Advice API
Set environment variables before starting backend:

- `LLM_API_KEY`: your LLM provider API key
- `LLM_MODEL` (optional): defaults to `gpt-5.1`
- `LLM_API_BASE_URL` (optional): defaults to `https://api.openai.com/v1`

Example:

```bash
export LLM_API_KEY="YOUR_KEY"
export LLM_MODEL="gpt-5.1"
export LLM_API_BASE_URL="https://api.openai.com/v1"
npm run dev
```

Endpoint:

- `POST /api/adoption-advice`

Request body example:

```json
{
  "animal_id": "A123456",
  "pet": {
    "name": "Luna",
    "type": "Cat",
    "breed": "Domestic Shorthair",
    "age": "2 years",
    "color": "Black/White"
  },
  "location": "Austin, Texas",
  "adopter_profile": {
    "first_time_owner": true
  }
}
```
