# Sal7lyy (صلحلي) — Source Register & Business Rules

## Source Register
1. **Official Website**: `https://sal7lyy.net/` — Primary source for brand identity (`#fedd16`, `#000000`, `Changa`), 6 service categories, 30-day warranty policy, free inspection + fixed pricing policy, Asyut HQ address, phone `01505820795`, WhatsApp `+201094410342`, Google Play ID `com.salally`, and historical 2021 metrics.
2. **Official Socials (linked directly in `sal7lyy.net` bundle)**:
   - Facebook: `https://www.facebook.com/sal7lyy/`
   - Instagram: `https://instagram.com/sal7lyyy`
   - LinkedIn: `https://www.linkedin.com/company/sal7lyy/` (also `linkedin.com/company/salahly` referenced in prompt)
   - Linktree: `https://linktr.ee/sal7lyy`
3. **Press & Broadcast**:
   - Shark Tank Egypt Season 2, Episode 13 (`https://www.youtube.com/watch?v=O3pTWbQRq1M`)
   - Youm7 & Shark Tank Egypt Directory — confirms Ahmed Hassan Kenawy & Rafik Mohamed, 6M EGP investment, Asyut & Sohag branches, and Sal7lyy Academy.

## Verified Business Rules
1. **Pricing & Assignment Model (`dispatch_fixed` default, configurable)**:
   - Verified directly from `sal7lyy.net`: Sal7lyy sends a vetted technician at the customer's chosen appointment time, performs a **free inspection** (`معاينة مجانية`), and presents a **centralized fixed price** (`السعر المحدد والثابت للصيانة، مش بمزاج الفني`).
   - Admin System Settings also includes a configurable `workflowMode` (`dispatch_fixed` | `competitive_quotation`) so operations can enable technician quotations for custom commercial contracts without changing code.
2. **Warranty Policy (`30` days default, configurable)**:
   - Verified on `sal7lyy.net`: `"ضمان علي جميع الاعمال 30 يوم"` / `"نديك ضمان شهر على الصيانة"`.
   - Stored in `system_settings.default_warranty_days = 30` and editable by Super Admin.
3. **Spare Parts**:
   - Company provides original spare parts (`هنوفرلك قطع أصلية`) with itemized line items on final invoices.
4. **Customer Privacy**:
   - Full phone number and street address are masked from unassigned technicians and exposed only after official assignment / dispatch authorization.
5. **Unverified / Configurable Items**:
   - Exact technician commission percentage (configurable default: `20%` platform fee, `80%` technician payout).
   - Live active technician headcount beyond historical `100` figure (derived dynamically from DB).
   - Card/Wallet gateway credentials (abstracted via `SAL7LYY_PAYMENT_PROVIDER`; cash on completion active immediately, online gateway marked pending merchant credentials).
   - iOS App Store URL (not present in `sal7lyy.net` bundle; marked unverified/coming soon rather than fabricated).
