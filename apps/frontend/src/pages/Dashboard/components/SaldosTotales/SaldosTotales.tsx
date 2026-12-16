import styles from "./SaldosTotales.module.css";

function SaldosTotales({ data, isLoading }: { data: any; isLoading: boolean }) {

  return (
    <section className={styles.balanceGrid} aria-label="Saldos totales">
      <article className={`${styles.balanceCard} ${styles.balanceCardArs}`}>
        <div className={styles.balanceCardTop}>
          <span className={styles.balanceCardLabel}>Saldo total en pesos</span>
          <span className={styles.balanceCardIcon}>$</span>
        </div>
        <strong className={styles.balanceCardValue}>
          {isLoading
            ? "Cargando..."
            : data
              ? `$ ${formatDashboardAmount(data.totals.ars)}`
              : "—"}
        </strong>
        <span className={styles.balanceCardCaption}>
          Equivalente total en pesos
        </span>
      </article>
      <article className={`${styles.balanceCard} ${styles.balanceCardUsd}`}>
        <div className={styles.balanceCardTop}>
          <span className={styles.balanceCardLabel}>Saldo total en dólares</span>
          <span className={styles.balanceCardIcon}>U$S</span>
        </div>
        <strong className={styles.balanceCardValue}>
          {isLoading
            ? "Cargando..."
            : data
              ? `U$S ${formatDashboardAmount(data.totals.usd)}`
              : "—"}
        </strong>
        <span className={styles.balanceCardCaption}>
          Equivalente total en dólares
        </span>
      </article>
    </section>
  )
}

function formatDashboardAmount(amount: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default SaldosTotales;