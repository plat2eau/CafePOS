# Phase 07: Native Hardware Enablement

## Goal

Make CafePOS feel native at billing counters and on Android tablets by adding hardware-capable
wrappers around the hosted SaaS app.

The native apps should not become separate product rewrites. They should host the web app and
provide secure bridge APIs for device capabilities.

## Architecture Direction

Core web app remains hosted:

- one backend service
- one web frontend
- one shared database
- native shells load the hosted app

Native apps provide bridge features:

- receipt printing
- KOT printing
- printer discovery
- configured printer selection
- cash drawer pulse where supported
- Android Bluetooth/USB printer access
- device settings storage

## Web-Native Contract

Add a small browser-side native bridge adapter:

```ts
type CafePosNativeBridge = {
  version: string
  platform: 'windows' | 'android'
  listPrinters(): Promise<Printer[]>
  printReceipt(payload: PrintPayload): Promise<PrintResult>
  printKot(payload: PrintPayload): Promise<PrintResult>
  openCashDrawer?(payload: CashDrawerPayload): Promise<PrintResult>
}
```

The web app should detect bridge availability and fall back to existing browser/debug print flows.

## Windows Wrapper

Recommended stack:

- Tauri with WebView2.
- Hosted CafePOS URL inside native window.
- Secure bridge commands for printer actions.
- Local device settings for printer names/profiles.
- Optional kiosk/autostart mode after pilots.

Windows bridge capabilities:

- list installed printers
- print receipt
- print KOT
- choose receipt printer
- choose kitchen printer
- set ESC/POS profile
- set paper width
- open cash drawer where supported

## Android Wrapper

Recommended stack:

- Capacitor.
- Hosted CafePOS URL in Android WebView.
- Native plugin for Bluetooth and USB printer workflows.

Android bridge capabilities:

- Bluetooth printer discovery/connect
- USB printer permission/connect where supported
- receipt print
- KOT print
- saved device settings
- clean Android permission prompts

## Device Settings

Device settings should be scoped carefully:

- cafe ID
- device ID
- platform
- receipt printer
- kitchen printer
- paper width
- ESC/POS profile
- auto-print options

Some settings can be local-only. Settings that affect support should sync to the backend if useful.

## Security

- Native bridge should only be available inside the native wrapper.
- Web code should treat bridge calls as privileged capabilities.
- Bridge payloads should include cafe/resource identity and be validated.
- Do not expose session tokens to native logs.
- Native apps should not bypass backend authorization.
- Print tokens should stay short-lived and tenant-scoped.

## Pilot Rollout

Start with Windows:

1. Receipt print bridge.
2. KOT print bridge.
3. Printer settings UI.
4. Installer packaging.
5. One pilot cafe counter setup.

Then Android:

1. Bluetooth printer proof of concept.
2. USB permission flow.
3. Tablet ordering/printing pilot.
4. Controlled APK distribution.
5. Play Store release only when needed.

## Test Strategy

- Bridge detection tests in web app.
- Browser fallback tests when bridge is absent.
- Unit tests for print payload builders.
- Manual hardware matrix for printers and paper widths.
- Windows pilot smoke test.
- Android pilot smoke test.

## Medium-Reasoning Milestones

### Milestone 07A: Add Web Native Bridge Adapter

Goal:

- Add a typed browser-side adapter that detects whether native bridge capabilities exist.

Stop when:

- The web app can call bridge methods when present and use browser fallback when absent.

Verify:

- Tests cover bridge-present and bridge-absent paths.

### Milestone 07B: Tenant-Scope Print Payloads

Goal:

- Ensure receipt/KOT payloads and tokens include cafe/resource identity.

Stop when:

- Native and browser print flows use the same tenant-safe payload builder.

Verify:

- Tests prove Cafe A cannot print Cafe B receipt/KOT data.

### Milestone 07C: Windows Receipt Printing Proof of Concept

Goal:

- Build the smallest Tauri/WebView2 wrapper that can print a receipt.

Stop when:

- One configured Windows printer can print a real receipt from the hosted app.

Verify:

- Manual smoke test on target Windows hardware.

### Milestone 07D: Windows KOT and Printer Settings

Goal:

- Add KOT printing, printer discovery, selected printers, paper width, and ESC/POS profile.

Stop when:

- Receipt and kitchen printers can be configured separately.

Verify:

- Manual smoke test for receipt and KOT printer paths.

### Milestone 07E: Windows Packaging

Goal:

- Package the Windows wrapper for controlled pilot installation.

Stop when:

- A pilot machine can install and launch the wrapper reliably.

Verify:

- Install, login, print, close, reopen, and print again.

### Milestone 07F: Android Bluetooth Printing Proof of Concept

Goal:

- Build the smallest Capacitor wrapper that can print to one supported Bluetooth printer.

Stop when:

- Android permission flow and Bluetooth print work on a pilot tablet.

Verify:

- Manual smoke test on target Android hardware.

### Milestone 07G: Android USB and Device Settings

Goal:

- Add USB printer support where practical and save device printer settings.

Stop when:

- Android tablet can remember printer configuration per cafe/device.

Verify:

- Reopen app and confirm settings persist and print still works.

## Success Criteria

- Web app works unchanged in normal browsers when native bridge is unavailable.
- Windows wrapper can print receipt and KOT to configured printers.
- Android wrapper can print to at least one supported Bluetooth printer.
- Device settings are remembered per device/cafe.
- Print actions remain tenant-scoped.
- No native app stores raw passwords or long-lived unsafe secrets.
- A pilot cafe can use the wrapper for a real counter workflow.

## Risks

- Printer behavior varies heavily by model and driver.
- WebView auth/session persistence must be tested carefully.
- Native bridge APIs can become a security risk if callable from untrusted pages.
- Supporting too many printer models early can slow core SaaS progress.

## Out of Scope

- Offline-first sync.
- Separate native UI rewrite.
- Play Store launch before controlled Android pilots.
- Signed Windows installer unless budget and sales need justify it.
