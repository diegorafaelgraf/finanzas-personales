import {
  useEffect,
  useMemo,
  useState,
} from "react";
import styles from "./Dashboard.module.css";

import DevelopEnvMessage from "./components/DevelopEnvMessage/DevelopEnvMessage";
import Heading from "./components/Heading/Heading";
import DashboardRateNote from "./components/DashboardRateNote/DashboardRateNote";
import SaldosTotales from "./components/SaldosTotales/SaldosTotales";

type FinancialAccountBalance = {
  financialAccountId: string;
  accountHolder: { name: string };
  financialAccountType: { name: string };
  currency: { code: string; name: string };
  isActive: boolean;
  balance: number;
  balanceArs: number;
  balanceUsd: number;
};

type AllAccountBalances = {
  valuationDate: string;
  exchangeRates: {
    usdArsBuy: { date: string; usdArsBuy: number };
    currenciesToUsd: { currencyId: string; date: string; usdValue: number }[];
  } | null;
  accounts: FinancialAccountBalance[];
  totals: { ars: number; usd: number };
};

type BlueDollarRate = {
  id: string;
  date: string;
  usdArsBuy: number;
};

const dashboardNumberFormat = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const originBalanceFormat = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});
const dashboardDateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
});
const quoteDateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeZone: "UTC",
});

type QuoteFreshnessState =
  "fresh" | "warning" | "stale" | "missing" | "not-required";

function getQuoteFreshness(
  date: string | null | undefined,
  referenceDate: string | Date,
  freshDays: number,
  warningDays: number,
) {
  if (!date) {
    return {
      state: "missing" as QuoteFreshnessState,
      label: "Sin cotización",
      title: "No se registró una cotización.",
    };
  }

  const quoteDate = new Date(date);
  const reference = new Date(referenceDate);
  if (
    !Number.isFinite(quoteDate.getTime()) ||
    !Number.isFinite(reference.getTime())
  ) {
    return {
      state: "missing" as QuoteFreshnessState,
      label: "Fecha inválida",
      title: "No se pudo interpretar la fecha de la cotización.",
    };
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const quoteDay = Date.UTC(
    quoteDate.getUTCFullYear(),
    quoteDate.getUTCMonth(),
    quoteDate.getUTCDate(),
  );
  const referenceDay = Date.UTC(
    reference.getUTCFullYear(),
    reference.getUTCMonth(),
    reference.getUTCDate(),
  );
  const ageInDays = Math.floor((referenceDay - quoteDay) / millisecondsPerDay);
  if (ageInDays < 0) {
    return {
      state: "stale" as QuoteFreshnessState,
      label: "Fecha futura",
      title: `La cotización está fechada ${quoteDateFormat.format(quoteDate)}.`,
    };
  }

  const dateLabel = quoteDateFormat.format(quoteDate);
  if (ageInDays <= freshDays) {
    return {
      state: "fresh" as QuoteFreshnessState,
      label: ageInDays === 0 ? "Actualizada hoy" : "Actualizada ayer",
      title: `Cotización del ${dateLabel}.`,
    };
  }
  if (ageInDays <= warningDays) {
    return {
      state: "warning" as QuoteFreshnessState,
      label: `Hace ${ageInDays} días`,
      title: `Cotización del ${dateLabel}.`,
    };
  }
  return {
    state: "stale" as QuoteFreshnessState,
    label: `Desactualizada · ${ageInDays} días`,
    title: `Cotización del ${dateLabel}.`,
  };
}

function QuoteFreshnessIndicator({
  date,
  referenceDate = new Date(),
  freshDays,
  warningDays,
  notRequired = false,
}: {
  date?: string | null;
  referenceDate?: string | Date;
  freshDays: number;
  warningDays: number;
  notRequired?: boolean;
}) {
  const freshness = notRequired
    ? {
      state: "not-required" as QuoteFreshnessState,
      label: "No requiere",
      title: "Esta moneda no requiere una cotización USD manual.",
    }
    : getQuoteFreshness(date, referenceDate, freshDays, warningDays);

  return (
    <span
      className={`quote-freshness quote-freshness-${freshness.state}`}
      aria-label={`${freshness.label}. ${freshness.title}`}
      title={freshness.title}
    >
      <span className="quote-freshness-dot" aria-hidden="true" />
      {freshness.label}
    </span>
  );
}

function formatDashboardAmount(amount: number) {
  return dashboardNumberFormat.format(amount);
}

function formatOriginBalance(account: FinancialAccountBalance) {
  return `${originBalanceFormat.format(account.balance)} ${account.currency.code}`;
}

async function request<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");

  const response = await fetch(`/api/${endpoint}`, { ...init, headers });
  const responseText = await response.text();
  let responseBody: unknown;

  if (responseText) {
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = responseText;
    }
  }

  if (!response.ok) {
    throw new Error(
      getErrorMessage(responseBody) ?? "Ocurrió un error inesperado.",
    );
  }

  return responseBody as T;
}

function getErrorMessage(body: unknown): string | undefined {
  if (typeof body === "string") return body;
  if (typeof body !== "object" || body === null || !("message" in body)) {
    return undefined;
  }

  const message = body.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return message
      .filter((item): item is string => typeof item === "string")
      .join(", ");
  }
  return undefined;
}

function Dashboard({ onAddBlueDollarRate, }: { onAddBlueDollarRate: () => void; }) {
  const [data, setData] = useState<AllAccountBalances | null>(null);
  const [blueDollarRate, setBlueDollarRate] = useState<BlueDollarRate | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [blueDollarRateError, setBlueDollarRateError] = useState<string | null>(
    null,
  );
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadBalances() {
      const [balancesResult, ratesResult] = await Promise.allSettled([
        request<AllAccountBalances>("financial-account/balances"),
        request<BlueDollarRate[]>("blue-dollar-rate"),
      ]);
      if (cancelled) return;

      const valuationDate =
        balancesResult.status === "fulfilled"
          ? new Date(balancesResult.value.valuationDate)
          : new Date();
      if (balancesResult.status === "fulfilled") {
        setData(balancesResult.value);
        setError(null);
      } else {
        setData(null);
        setError(
          balancesResult.reason instanceof Error
            ? balancesResult.reason.message
            : "No se pudieron cargar los saldos.",
        );
      }

      if (ratesResult.status === "fulfilled") {
        const latestRate = ratesResult.value
          .filter((rate) => new Date(rate.date) <= valuationDate)
          .sort(
            (left, right) =>
              new Date(right.date).getTime() - new Date(left.date).getTime(),
          )[0];
        setBlueDollarRate(latestRate ?? null);
        setBlueDollarRateError(null);
      } else {
        setBlueDollarRate(null);
        setBlueDollarRateError(
          ratesResult.reason instanceof Error
            ? ratesResult.reason.message
            : "No se pudo consultar la cotización del dólar blue.",
        );
      }
      setIsLoading(false);
    }

    void loadBalances();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  function retryLoad() {
    setData(null);
    setBlueDollarRate(null);
    setError(null);
    setBlueDollarRateError(null);
    setIsLoading(true);
    setRetryKey((key) => key + 1);
  }

  const valuationLabel = data
    ? dashboardDateFormat.format(new Date(data.valuationDate))
    : null;
  const accountsByUsdBalance = useMemo(
    () =>
      data
        ? [...data.accounts].sort(
          (left, right) => right.balanceUsd - left.balanceUsd,
        )
        : [],
    [data],
  );

  return (
    <>
      <DevelopEnvMessage />
      <Heading
        valuationLabel={valuationLabel}
        isLoading={isLoading}
        error={!!error}
      />
      <DashboardRateNote
        valuationLabel={valuationLabel}
      />
      {error && (
        <div className="alert alert-error dashboard-error" role="alert">
          <span className="alert-icon">!</span>
          <span>{error}</span>
          <button className="dashboard-retry" onClick={retryLoad} type="button">
            Reintentar
          </button>
        </div>
      )}
      <SaldosTotales
        data={data}
        isLoading={isLoading}
      />
      <div className={`dashboard-rate-note ${styles.caveatNote}`}>
        <span className="note-icon" aria-hidden="true">
          i
        </span>
        <span>
          Los equivalentes son estimativos: se usa USD/ARS compra para
          conversiones en ambos sentidos; la cotización efectiva de compra o
          venta puede diferir.
        </span>
      </div>

      <section
        className={styles.blueRate}
        aria-label="Cotización del dólar blue"
      >
        <div>
          <strong>Dólar blue compra</strong>
          <span>
            {blueDollarRate
              ? `$ ${formatDashboardAmount(blueDollarRate.usdArsBuy)} · ${quoteDateFormat.format(new Date(blueDollarRate.date))}`
              : blueDollarRateError
                ? "No disponible"
                : "Sin cotización disponible"}
          </span>
        </div>
        <div className={styles.blueRateActions}>
          {isLoading ? (
            <span className="quote-freshness quote-freshness-not-required">
              <span className="quote-freshness-dot" aria-hidden="true" />
              Consultando...
            </span>
          ) : blueDollarRateError ? (
            <span className={styles.blueRateError} role="alert">
              No se pudo consultar la cotización: {blueDollarRateError}
            </span>
          ) : (
            <QuoteFreshnessIndicator
              date={blueDollarRate?.date}
              referenceDate={data?.valuationDate ?? new Date()}
              freshDays={1}
              warningDays={3}
            />
          )}
          <button
            className={styles.rateAction}
            onClick={onAddBlueDollarRate}
            type="button"
          >
            Cargar cotización
          </button>
        </div>
      </section>

      <section
        className={`${styles.accountsPanel} panel`}
        aria-label="Cuentas financieras"
      >
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">PORTAFOLIO</div>
            <h2>Cuentas financieras</h2>
            <p>Saldo de origen y su valor estimado en otras monedas.</p>
          </div>
          <span className="record-count">
            {isLoading
              ? "Cargando..."
              : data
                ? `${data.accounts.length} cuentas`
                : "—"}
          </span>
        </div>

        <div className="table-scroll">
          <table className={styles.accountsTable}>
            <thead>
              <tr>
                <th>Cuenta financiera</th>
                <th>Moneda de origen</th>
                <th>Saldo de origen</th>
                <th>Saldo en pesos</th>
                <th>Saldo en U$S</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className={styles.tableState} colSpan={5}>
                    <span className="spinner" />
                    Cargando saldos de cuentas...
                  </td>
                </tr>
              ) : accountsByUsdBalance.length ? (
                accountsByUsdBalance.map((account) => (
                  <tr key={account.financialAccountId}>
                    <td>
                      <div className={styles.accountIdentity}>
                        <span className={styles.accountIcon}>
                          {account.accountHolder.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span>
                          <strong>{account.accountHolder.name}</strong>
                          <small>{account.financialAccountType.name}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="code-pill">{account.currency.code}</span>
                      <span className={styles.currencyName}>
                        {account.currency.name}
                      </span>
                    </td>
                    <td className={styles.amount}>
                      {formatOriginBalance(account)}
                    </td>
                    <td className={styles.amount}>
                      <strong>
                        $ {formatDashboardAmount(account.balanceArs)}
                      </strong>
                    </td>
                    <td className={styles.amount}>
                      <strong>
                        U$S {formatDashboardAmount(account.balanceUsd)}
                      </strong>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className={styles.tableState} colSpan={5}>
                    {error
                      ? "No se pudieron cargar las cuentas."
                      : "Todavía no hay cuentas financieras."}
                  </td>
                </tr>
              )}
            </tbody>
            {data && (
              <tfoot>
                <tr>
                  <td colSpan={3}>Total estimado</td>
                  <td className={styles.amount}>
                    <strong>$ {formatDashboardAmount(data.totals.ars)}</strong>
                  </td>
                  <td className={styles.amount}>
                    <strong>
                      U$S {formatDashboardAmount(data.totals.usd)}
                    </strong>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </>
  );
}

export default Dashboard;