# CanMap — CAN DBC Syntax & Analyzer

![CanMap Preview](https://raw.githubusercontent.com/Mo-Hakeem/canmap-dbc/main/screenshots/preview.png)

Syntax highlighting, outline symbols, and an interactive **CAN Database Analyzer** for `.dbc` files.

---

## Why CanMap?

Raw `.dbc` files pack message IDs, signal start bits, Motorola/Intel byte orders, scaling, and enum tables into hard-to-read lines. **CanMap** turns any `.dbc` file into a structured, searchable reference:

- **Messages & 8-Byte Bit-Layout** — displays Standard (11-bit) and Extended (29-bit) CAN IDs, DLC, transmitter ECU, an **8-byte bit-layout grid**, and **Expand All / Collapse All**.
- **Signals & Value Tables** — inspect start bit, length, endianness (`Motorola` / `Intel`), signedness, scale/offset, `[min..max]`, unit, receivers, and `VAL_` enum labels.
- **ECUs** — view all `BU_` network nodes at a glance.
- **Export & Copy** — **Export C Header (`.h`)** with `CAN_ID_*`, `CAN_DLC_*`, and signal bit-offset `#define`s, **Export CSV**, and **Click-to-Copy** IDs and signal names.
- **Text Editor Support** — syntax highlighting and Outline (`Ctrl+Shift+O`) across `BO_` messages and `SG_` signals, plus a one-click toggle between **CanMap DBC Analyzer** and **Open Raw Text**.

---

## EmbeddedMap Suite

Part of the **EmbeddedMap Pack** (`MohamedHakeem.embeddedmap-pack`):
- **HexMap** (`hexmap-viewer`) · **LinkMap** (`linkmap-ld`) · **MemMap** (`ldmap-syntax`) · **ElfMap** (`elfmap-viewer`) · **LinMap** (`ldf-syntax-analyzer`) · **CanMap** (`canmap-dbc`) · **StackMap** (`stackmap-su`) · **SvdMap** (`svdmap-svd`)

## License

MIT — see [LICENSE](LICENSE).
