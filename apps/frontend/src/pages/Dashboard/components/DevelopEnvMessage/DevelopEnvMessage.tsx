import styles from "./DevelopEnvMessage.module.css";

function DevelopEnvMessage() {
  return (
    <>
      {import.meta.env.DEV && (
        <aside
          className={styles.developmentBanner}
          aria-label="Entorno de desarrollo"
        >
          <span className={styles.developmentBannerLabel}>DEVELOP</span>
          <span>Base de datos separada de la AppImage publicada.</span>
        </aside>
      )}
    </>
  )
}

export default DevelopEnvMessage;