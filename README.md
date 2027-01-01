<div align="center">

# AUTODRIVELAB

**Physics-Based Vehicle Dynamics & 3D Telemetry Platform**

[![Live Platform](https://img.shields.io/badge/Live-autodrivelab.vercel.app-DC2626?style=for-the-badge)](https://autodrivelab.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-0B0B0D?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-3D_Wind_Tunnel-0B0B0D?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

[Website](https://autodrivelab.vercel.app) · [Simulators](https://autodrivelab.vercel.app/en/simulator/acceleration) · [YouTube (@AutoDriveLab)](https://www.youtube.com/@AutoDriveLab)

</div>

---

<!-- Ekran görüntüsünü repo içine docs/preview.png olarak ekleyince aşağıdaki satırın yorum işaretini kaldır -->
<!-- ![AutoDriveLab Hero & 3D Wind Tunnel](./docs/preview.png) -->

## Overview

**AutoDriveLab** is a real-time vehicle dynamics and telemetry simulation platform designed to bridge automotive engineering theory with interactive web visualization. Instead of relying on static spec-sheet estimates, performance metrics are computed through a time-stepped numerical physics engine (`dt = 0.01 s`) calibrated against real-world factory and track data.

## Core Simulation Modules

| Module | Route | Engineering Model |
| :--- | :--- | :--- |
| **Acceleration & Gear Ratio** | `/simulator/acceleration` | Time-stepped longitudinal dynamics (`dt = 0.01 s`) integrating torque curves, transmission gear ratios, tire traction limits, rolling resistance, and aerodynamic drag to compute `0–100 km/h` and real `Vmax`. |
| **Drag Race** | `/simulator/drag` | Head-to-head vehicle launch and quarter-mile telemetry comparison with live speed, distance, and elapsed time deltas. |
| **Thermal Braking** | `/simulator/braking` | Deceleration modeling (`100–0 m`) factoring in kinetic energy dissipation, brake rotor thermal load, and fade behavior. |
| **Aero & 3D Wind Tunnel** | `/simulator/aero` | Interactive **Three.js** 3D wind tunnel visualizing real-time drag (`Cd`) and downforce airflow streamlines across speed regimes and atmospheric conditions. |

### Additional Capabilities
- **Custom Vehicle Sandbox:** Define custom power, torque, curb weight, drag coefficient (`Cd`), frontal area, and drivetrain parameters to test hypothetical builds in seconds.
- **Shareable Telemetry Cards:** Export simulation results as clean, high-contrast PNG telemetry summaries.
- **Vehicle Catalog & Comparison:** Browse technical specifications and run side-by-side comparisons.
- **Bilingual Interface:** Full Turkish (`/tr`) and English (`/en`) localization.

## Tech Stack

- **Framework:** Next.js (App Router) & React
- **Language:** TypeScript
- **3D & Visualization:** Three.js (3D Wind Tunnel) & interactive telemetry charts
- **Styling:** Tailwind CSS — Cockpit Dark Mode (`#0B0B0D` Carbon Black, `#18181B` Anthracite, `#A1A1AA` Metallic Silver, `#DC2626` Racing Red)
- **Backend / Data:** Supabase
- **Deployment & SEO:** Vercel, dynamic `sitemap.xml`, OpenGraph imagery, and JSON-LD structured data

## Local Development

```bash
# 1. Clone the repository
git clone [https://github.com/Umut-Ozel/AutoDriveLab.git](https://github.com/Umut-Ozel/AutoDriveLab.git)
cd AutoDriveLab

# 2. Install dependencies
npm install

# 3. Configure environment variables
# Create a .env.local file with your Supabase credentials:
# NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# 4. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to launch the platform.

## Roadmap

- [x] Real-time `dt = 0.01 s` physics core & multi-vehicle calibration
- [x] 4 simulation modules (Acceleration, Drag, Thermal Braking, 3D Wind Tunnel)
- [x] Custom Vehicle Sandbox & PNG telemetry export
- [x] Bilingual support (TR / EN) & SEO schema architecture
- [ ] Expanded vehicle database & additional real-world test vehicles
- [ ] Telemetry CSV export & lap-sector modeling

---

<div align="center">

Built by **[Umut Özel](https://github.com/Umut-Ozel)** — Automotive Engineering Student  
[Website](https://autodrivelab.vercel.app) · [YouTube](https://www.youtube.com/@AutoDriveLab) · [LinkedIn](https://www.linkedin.com/in/umut-%C3%B6zel-01b9a43b2)

</div>
