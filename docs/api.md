# API Overview

## Authentication
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me

## Donor features
- GET /api/donor/profile
- PUT /api/donor/profile
- GET /api/donor/history
- POST /api/donor/donate
- GET /api/donor/eligibility

## Requests and inventory
- GET /api/requests
- POST /api/requests
- PUT /api/requests/{request_id}/status
- GET /api/inventory
- POST /api/inventory
- GET /api/inventory/report

## AI assistant
- GET /api/ai/predict/{blood_group}
- GET /api/ai/recommend-donors
- POST /api/ai/chat

## Contact
- POST /api/contact
