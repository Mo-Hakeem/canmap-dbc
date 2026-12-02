# CanMap (`canmap-dbc`) — Code & Feature Review (`v0.2.0`)

A technical review of **CanMap — CAN DBC Analyzer** (`can_dbc_ext` v0.2.0) covering **code/UX findings** and **recommended new features**.

---

## 1. Findings (Bugs, Edge Cases & Improvements)

### 1.1 Advertised "hover docs" do not exist
- **Where:** `package.json` (line 4); `extension.vsixmanifest` (line 6); `src/extension.ts` (lines 88–97)
- **What happens:** Both manifests advertise `"hover docs"`, but `activate()` never calls `vscode.languages.registerHoverProvider`.
- **Fix:** Implement and register a `DbcHoverProvider` showing decoded `BO_` / `SG_` / `VAL_` / `CM_` metadata on hover in `.dbc` text files.

### 1.2 Broken Motorola (`@0`) bit-layout slot math & CAN-FD DLC clipping
- **Where:** `src/webview.ts` (`renderMessages`, lines 140–157); `test/fixtures/vehicle.dbc` (lines 23, 43)
- **What happens:**
  - `byteSlots` computes `eb = Math.min(7, Math.floor((s.startBit + s.bitLen - 1) / 8))`, which is only valid for Intel (`@1`) signals. For Motorola (`@0`) signals (where `startBit` is the MSB in Vector sawtooth bit numbering), byte spans are miscalculated.
  - `byteSlots` caps at `Math.min(8, m.dlc)`, truncating CAN-FD payloads (`dlc` 12–64).
  - Each byte cell only renders `names[0]`, hiding co-located signals in the same byte outside hover tooltips.
- **Fix:** Implement true Motorola (`@0`) vs Intel (`@1`) bit-walk mapping, support CAN-FD up to 64 bytes, and display all signals/bits in each byte.

### 1.3 `CM_` comments are never displayed & fail on embedded quotes / multiline text
- **Where:** `src/parser.ts` (lines 41, 125–137); `src/webview.ts` (lines 127–204)
- **What happens:** `DbcMessage.comment` and `DbcSignal.comment` are parsed but never rendered in the webview. Additionally, `"([^"]*)"` fails on escaped/embedded quotes (including `test/fixtures/vehicle.dbc:14`) and line-by-line splitting drops multiline `CM_` comments.
- **Fix:** Parse multiline/escaped quoted `CM_` blocks and render comments in Messages & Signals tables.

### 1.4 C header export produces colliding macros & omits key metadata
- **Where:** `src/webview.ts` (`generateCHeader`, lines 213–228)
- **What happens:** Emits `#define CAN_SIG_<SIGNAL>_START` without message-name scoping (`m.name`), causing duplicate `#define` collisions for common signals (`CRC`, `Counter`, `Status`), and omits `isExtended`, `endian`, `signed`, `scale`, `offset`, and `VAL_` enums.
- **Fix:** Scope macros as `CAN_<MSG>_<SIG>_*`, include scaling/endianness/extended-ID metadata, and emit `VAL_` enums.

### 1.5 Silent UI truncation, Outline extended-ID bug, UTF-8-only decoding & thin tests
- **Where:** `src/webview.ts` (lines 134, 137, 191); `src/extension.ts` (lines 15, 19, 46); `test/parser.test.js`; `make_vsix.ps1` (line 25)
- **What happens:**
  - Messages slice silently at 250 and Signals at 1,000 with no truncation banner.
  - `DbcSymbolProvider` does not mask off the `0x80000000` extended-ID bit and only matches indented `^\s+SG_`.
  - `Buffer.from(raw).toString('utf8')` corrupts Windows-1252/ISO-8859-1 Vector CANdb++ `.dbc` files.
  - `test/parser.test.js` has only 1 coarse count check; `make_vsix.ps1` hardcodes `0.2.0`.

---

## 2. Recommended New Features

1. **Accurate 64-Bit / CAN-FD 64-Byte Bit-Matrix & Layout Linter**: Interactive byte×bit grid supporting Motorola (`@0`) and Intel (`@1`) bit-walk rules, CAN-FD up to 64 bytes, and `DiagnosticCollection` warnings for overlapping signals (respecting mux branches) or signals exceeding `DLC * 8`.
2. **Live CAN Frame Hex Encoder / Decoder ("Bit Calculator")**: Paste a raw hex CAN payload (from `candump`/CANoe/debugger) into any message card to decode raw, physical (`raw * scale + offset`), and `VAL_` enums—or edit physical values to generate the packed hex frame.
3. **Full DBC Attribute, Group & J1939 Support + Text HoverProvider**: Parse `BA_` (`GenMsgCycleTime`, `GenMsgSendType`, `GenSigStartValue`, `VFrameFormat`), `SIG_GROUP_` (E2E CRC/counter), `VAL_TABLE_`, `BO_TX_BU_`, and `SG_MUL_VAL_`; decode 29-bit J1939 IDs (Priority, PGN, SA); and implement `HoverProvider` in `.dbc` files.
4. **Production C/C++ Pack/Unpack Generator & DBC Diff Tool**: Generate collision-free `CAN_<MSG>_<SIG>_*` macros, `VAL_` enums, and `static inline` pack/unpack helpers; add **Compare DBCs** to diff IDs, DLCs, bit offsets, and scaling across releases.
5. **Multiplexed Branch View & ECU TX/RX Bus-Load Matrix**: Filter multiplexed messages by mux selector (`m0`, `m1`, ...) and upgrade the `ECUs` tab to a TX/RX matrix with estimated bus load (`GenMsgCycleTime` + baudrate).

---

## 3. Suggested Priority Order

| Priority | Item | Effort | Impact |
| :--- | :--- | :--- | :--- |
| **P0** | Fix Motorola (`@0`) bit-layout math & scope C header macros | Small–Medium | Correctness on real automotive DBCs |
| **P0** | Implement `DbcHoverProvider`, display `CM_` comments, & mask extended ID in Outline | Small | Delivers advertised features |
| **P1** | Support multiline `CM_` + Windows-1252 fallback + pagination/truncation banner | Small | Handles Vector CANdb++ files cleanly |
| **P1** | Expand `test/parser.test.js` (Motorola/Intel, ext IDs, `CM_`, `VAL_`, `SIG_VALTYPE_`) | Small | Regression safety |
| **P2** | Live CAN Frame Hex Encoder/Decoder + `DiagnosticCollection` overlap linter | Medium | High daily automotive value |
| **P3** | `BA_`/`SIG_GROUP_`/J1939 decoding + DBC Diff + Bus-load matrix | Medium–Large | Complete CAN/CAN-FD suite |
