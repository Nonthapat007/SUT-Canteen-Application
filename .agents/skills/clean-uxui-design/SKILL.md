---
name: clean-uxui-design
description: >-
  Standards and procedures for modern, clean UI/UX design in SUT Canteen Express.
  Enforces strictly no emojis or Unicode symbols, minimal purpose-driven vector SVG icons,
  Thai-first text hygiene, food-first visual hierarchy, applied UX Laws (Hick's, Fitts's,
  Jakob's, Miller's, Visibility of System Status), modern Bento layouts, and cross-platform feedback.
---

# Clean UI/UX Design Guidelines

This skill defines the visual design, UX laws, and interaction standards for SUT Canteen Express. Follow these guidelines whenever creating, reviewing, or refactoring any screen, modal, card, or auth flow.

---

## 1. Strictly No Emojis or Unicode Symbols (ห้ามใช้อีโมจิและสัญลักษณ์อักษรพิเศษ)

- **Do NOT use Unicode emojis** (e.g., 🔥, ⚡, 🍚, 🍜, 🥤, 🍰, 💳, 🛒, 📍, ⏱) or **Unicode arrows/checkmarks** (`→`, `←`, `✓`, `✔`) in buttons, chips, titles, badges, or dialogs.
- **Why**: Emojis and special Unicode glyphs render inconsistently across iOS, Android, and Web, breaking alignment and looking unprofessional.
- **Rule**:
  - Use vector icons from `src/components/common/Icon.js` (e.g., `<Icon name="arrow-right" />`, `<Icon name="check" />`) where a suitable icon exists.
  - If no suitable vector icon exists, use **clean Thai text only** without icons or emojis.

---

## 2. Minimalist & Honest Icon Usage (ใช้ไอคอนเท่าที่จำเป็นและตรงหน้าที่)

- **Vector Icons Only**: Always import and use `<Icon name="..." />` from `src/components/common/Icon.js`.
- **Semantic Affordance (Jakob's Law)**: Icons must match user expectations and real functionality (e.g., use `help` for Help Center, never `gear` unless it opens general settings).
- **No Decorative Clutter**: Omit icons on input prefixes or category chips unless they give immediate cognitive value.
- **Category Chips Standard**:
  - `ทั้งหมด` -> Text only
  - `แนะนำ` -> Vector icon `flame` + text
  - `พร้อมหยิบ` -> Vector icon `zap` + text
  - Specific food categories (`ข้าว/ตามสั่ง`, `ก๋วยเตี๋ยว`, `เครื่องดื่ม`, `ของหวาน`) -> **Pure clean text, no icon**.
- **Brand Logo Asset**: Use `require('../../../assets/logo.png')` (square `1:1` in a rounded container with `overflow: 'hidden'`) on auth screens instead of generic food icons.

---

## 3. Food-First Visual Hierarchy (เน้นภาพอาหารชัดเจน)

- **Food Cards & Search**: Always display a clear rounded food thumbnail (`88×88px` or `96×96px`, `borderRadius: 14`).
- **Orders & History (`OrderTrackingView`)**: Prioritize **actual dish photos over stall graphic logos**:
  1. Item photo (`order.items[0].imageUrl || image`)
  2. Matched menu photo inside `stalls`
  3. `getFoodImageFallback(itemName)` from `src/utils/imageUtils.js`
  4. Stall image fallback (`getStallImageFallback`) only when no dish info exists.
  - Elevate the **dish name** as the primary bold title, with stall name and Thai canteen name as secondary metadata.
- **Overlay Badges**:
  - `แนะนำ`: Top-left primary orange badge with `<Icon name="flame" size={9} color="#FFFFFF" variant="filled" />`.
  - `พร้อมหยิบ`: Bottom-left emerald green (`#10B981`) badge with `<Icon name="zap" size={9} color="#FFFFFF" variant="filled" />`.

---

## 4. Text & Thai-First Hygiene (ลดความรกและคุมภาษาให้สม่ำเสมอ)

- **Consistent Thai Labels**: Match screen titles to `BottomNavBar` tabs (`หน้าหลัก`, `ค้นหา`, `คำสั่งซื้อ`, `โปรไฟล์`) — avoid mixing English titles (`Profile`, `Quick Actions`, `Log Out`) with Thai tabs.
- **No Redundant English Parentheticals**: Drop duplicate translations in parentheses (`รหัสผ่าน`, `จดจำฉันไว้`, `สมัครสมาชิก` — not `รหัสผ่าน (Password)`, `(Remember Me)`, `(Sign Up)`).
- **Clean Location / Canteen Names**:
  - Strip trailing English parentheticals on compact pills (e.g., `building.name.split(' (')[0]`) so pills don't truncate mid-word (`กลุ่มหอพักสุรนิเวศ (Surani...`).
  - Normalize English canteen names (e.g., `Kasalong Canteen` -> `โรงอาหารกาสะลองคำ`) consistently across orders.
- **No Duplicate Branding**: Never repeat the app title twice in the header area (e.g., logo lockup + duplicate heading text).
- **Strip Raw Meta Comments**: Always sanitize food descriptions via `parseMenuDescription(desc, name)` from `src/services/dbService.js` to remove `<!--OPTIONS:...-->` and `<!--GRAB_AND_GO:...-->`, and keep card descriptions to `numberOfLines={1}`.

---

## 5. Applied UX Laws & Modern Bento Layouts

- **Hick's Law (No Redundant Controls or Dead Buttons)**:
  - Keep **one clear entry point** per action (e.g., do not duplicate `แก้ไขโปรไฟล์` inside Settings when the Profile Identity Card already provides avatar edit + `แก้ไข` button; do not put a separate `ประวัติ` button above a `สำเร็จแล้ว` filter tab).
  - Hide role-irrelevant options (e.g., hide student `SUT Mail` options on Merchant sign-in) and remove unimplemented placeholder buttons instead of letting them trigger misleading errors.
- **Fitts's Law (Clear Touch Targets)**:
  - Use explicit, comfortably sized pill/button CTAs (e.g., `+ เติมเงิน` chip on the Wallet card instead of `9px` hint text; generous `hitSlop` and spacing on interactive star ratings).
- **Miller's Law & Law of Common Region**:
  - Group settings into concise cards (≤ 5–6 rows per card) with clear section titles (`ทางลัด`, `การตั้งค่า`) and `rowDivider` aligned to text (`marginLeft: 62`).
  - Prefer **compact Bento Grids** (e.g., horizontal Profile Identity Card, 2-column dark `#0F172A` Wallet + crisp `#FFFFFF` Rewards Bento cards, slim 1-row Rewards Banner) so primary content fits cleanly above the fold.
- **Visibility of System Status & Honest Data**:
  - Derive badges, counts, and tiers dynamically from live state (`rewardsPoints >= 500 ? 'Gold' : rewardsPoints >= 100 ? 'Silver' : 'Member'`, live favorites count, active customizations count).
  - Multi-step order progress trackers must render connecting track lines between completed steps (`จองคิว` — `เข้าครัว` — `กำลังปรุง` — `พร้อมรับ`).
  - Render an explicit Empty State for **every** filter view (`ทั้งหมด`, `กำลังทำ`, `สำเร็จแล้ว`), never a blank screen when a filtered list is empty.

---

## 6. Direct, Cross-Platform & Frictionless Interaction

- **Order from Search**: Let users customize toppings (`FoodItemModal`) and schedule arrival (`ClassSyncModal`) directly from search results.
- **Cross-Platform Feedback (Web + Mobile)**: `Alert.alert` does not reliably render on Expo Web (`Platform.OS === 'web'`). Prefer inline banners/toasts (`infoBanner`, `toastNotice`) for form hints, forgot-password guidance, rating confirmations, and reward feedback.
- **Per-User Local Persistence**: Persist user-scoped UI state (such as order ratings) in `AsyncStorage` keyed by normalized user email/ID.
- **Safe Bottom Padding**: Always include `height: 90` to `100` at the bottom of consumer `ScrollView` screens so cards never clip behind `BottomNavBar`.

---

## 7. Pre-Finish Verification Checklist

Before finishing any UI change, verify with Node/Babel (`babel-preset-expo`) that:
1. All modified screens compile cleanly with zero syntax errors.
2. All `<Icon name="..." />` values exist in `src/components/common/Icon.js`.
3. All `styles.*` references exist in `StyleSheet.create({...})`.
4. Zero Unicode emojis or Unicode arrows (`→`, `←`, `✓`) remain in JSX strings.
