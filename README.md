# OptiCorp

Web application migrated from the Delphi Win32 / Microsoft Access (`PAT_db.mdb`) OptiCorp PAT 2026 project.

## Features
- **Authentication & Registration**: Role-based sign-in (`Admin`, `Dispatcher`, `Consumer`), quick tester prefills, and new consumer registration with 8-4 password validation.
- **Admin Portal**: Full CRUD and validation for Users, Partner Brands, Warehouses, Inventory, and Fleet Trucks, plus incoming request ticket handling.
- **Consumer Portal**: Wardrobe management (clean, maintain, discard/donate), weather-aware 3-factor outfit recommendation & compatibility engine, wallet deposits, and clothing shop.
- **Dispatcher Portal**: Vehicle load calculation, Dijkstra + Nearest Neighbour national route optimisation across 6 depots, stock-run backhauls, dispatch manifest generation, and stop-by-stop delivery replay.

## Running Locally
```bash
npm install
npm run dev
```
The app runs on `http://0.0.0.0:3000`.
