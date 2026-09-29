import { fmt } from "./format";

const styles = {
  bar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 20px",
    borderBottom: "1px solid var(--border)",
    background: "var(--panel)",
  },
  foldLauncher: {
    background: "none",
    border: "1px solid var(--magenta)",
    color: "var(--magenta)",
    borderRadius: 6,
    padding: "8px 14px",
    fontFamily: "var(--font-display)",
    fontSize: 11,
    letterSpacing: "0.08em",
  },
};

interface TopBarProps {
  credits: number;
  ratePerSecond: number;
  onOpenFold: () => void;
}

export function TopBar({ credits, ratePerSecond, onOpenFold }: TopBarProps) {
  return (
    <div style={styles.bar}>
      <div className="mono">
        <span className="credit-figure">{fmt(credits)}</span> CR &nbsp;
        <span className="rate-figure">+{fmt(ratePerSecond)}</span>/s
      </div>
      <button style={styles.foldLauncher} onClick={onOpenFold}>
        FOLD SPACE
      </button>
    </div>
  );
}
