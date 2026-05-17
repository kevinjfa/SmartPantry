# Household Manager (React Native)

This project is a React Native (Expo) port of the **Stitch Pantry Dashboard Overview** UI bundle you provided.

## What’s included
- Bottom tabs: **Dashboard**, **Closets**, **Shopping**, **Settings**
- Stack screens:
  - Kitchen Pantry Inventory
  - Alerts Center
  - Recipe Recommendations + Recipe Details
  - Edit Item
  - Price Comparison (Almond milk)
- Mock data in `src/data/mock.ts` so the UI works out of the box.

## Run locally
1) Install dependencies
```bash
npm install
```

2) Start Expo
```bash
npm run start
```

## Hook up your FastAPI backend
Search for `UI stub` in screens. Replace mock data with calls to your API:
- Create a small client in `src/utils/api.ts` (fetch/axios)
- Add auth/token handling if needed
- Replace the local screen state with server responses

## Notes
- This is a UI-first conversion (from the HTML mockups) and does **not** include an automatic Angular-to-RN code translation.
- If you share your real Angular + FastAPI project zip, I can map routes/components/services to these RN screens and wire the API calls end-to-end.
