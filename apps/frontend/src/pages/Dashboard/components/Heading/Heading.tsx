import styles from "./Heading.module.css";

function Heading({ valuationLabel, isLoading, error }: { valuationLabel?: string | null; isLoading: boolean; error?: boolean }) {
  return (
    <section className={styles.heading}>
      <div>
        <div className="eyebrow">RESUMEN GENERAL</div>
        <h1>Tu patrimonio, de un vistazo</h1>
        <p>Un resumen de tus saldos y cuentas financieras.</p>
      </div>
      <span
        className={`${styles.dataBadge}${error ? ` ${styles.dataBadgeError}` : ""}`}
      >
        <span className="status-dot" />
        {isLoading
          ? "CARGANDO SALDOS"
          : valuationLabel
            ? `VALUADO ${valuationLabel}`
            : "SALDOS NO DISPONIBLES"}
      </span>
    </section>
  )
}

export default Heading;