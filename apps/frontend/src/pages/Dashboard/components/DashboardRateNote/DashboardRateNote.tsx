import "../../../../App.css"

function DashboardRateNote({ valuationLabel }: { valuationLabel?: string | null }) {
  return (

    <div className="dashboard-rate-note">
      <span className="note-icon" aria-hidden="true">
        i
      </span>
      <span>
        {valuationLabel
          ? `Valuación al ${valuationLabel}. Se usan las últimas cotizaciones disponibles.`
          : "Los saldos se calculan con los movimientos y cotizaciones configurados."}
      </span>
    </div>
  );
}

export default DashboardRateNote;