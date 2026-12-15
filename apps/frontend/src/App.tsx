import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import "./App.css";

type EntityKey =
  | "account-holder"
  | "financial-account-type"
  | "financial-account"
  | "currency"
  | "currency-type"
  | "category";

type PageKey =
  | "dashboard"
  | "reports"
  | "administration"
  | "movements"
  | "account-movements"
  | "blue-dollar-rate"
  | "dollar-currency-quotes";

type AdminRecord = {
  id: string;
  name?: string;
  code?: string;
  symbol?: string;
  accountHolderId?: string;
  financialAccountTypeId?: string;
  currencyId?: string;
  currencyTypeId?: string;
  movementCount?: number;
  usdQuoteDate?: string | null;
  currencyType?: { name: string };
  accountHolder?: { name: string };
  financialAccountType?: { name: string };
  currency?: { id?: string; name: string; code: string; symbol?: string };
  _count?: { movements: number };
  isActive?: boolean;
};

type DollarCurrencyQuote = {
  id: string;
  currencyId: string;
  date: string;
  usdValue: number;
  currency: { id: string; code: string; name: string };
};

type DollarQuoteCurrency = {
  id: string;
  code: string;
  name: string;
};

type FormField = {
  name: string;
  label: string;
  placeholder: string;
  type?: "text" | "select";
  optionsEndpoint?: string;
  optionLabel?: (record: AdminRecord) => string;
};

type Column = {
  label: string;
  render: (record: AdminRecord) => ReactNode;
};

type EntityConfig = {
  label: string;
  singular: string;
  plural: string;
  endpoint: string;
  icon: string;
  fields: FormField[];
  columns: Column[];
  emptyOptionsHint?: string;
};

const entities: Record<EntityKey, EntityConfig> = {
  "account-holder": {
    label: "Bancos y Entidades Financieras",
    singular: "banco o entidad financiera",
    plural: "bancos y entidades financieras",
    endpoint: "account-holder",
    icon: "BK",
    fields: [
      { name: "name", label: "Nombre", placeholder: "Ej. Banco Provincia" },
    ],
    columns: [{ label: "Nombre", render: (record) => record.name }],
  },
  "financial-account-type": {
    label: "Tipos de cuenta",
    singular: "tipo de cuenta",
    plural: "tipos de cuenta",
    endpoint: "financial-account-type",
    icon: "TC",
    fields: [
      { name: "name", label: "Nombre", placeholder: "Ej. Caja de ahorro" },
    ],
    columns: [{ label: "Nombre", render: (record) => record.name }],
  },
  "financial-account": {
    label: "Cuentas Financieras",
    singular: "cuenta financiera",
    plural: "cuentas financieras",
    endpoint: "financial-account",
    icon: "CF",
    fields: [
      {
        name: "accountHolderId",
        label: "Titular",
        placeholder: "Selecciona un titular",
        type: "select",
        optionsEndpoint: "account-holder",
      },
      {
        name: "financialAccountTypeId",
        label: "Tipo de cuenta",
        placeholder: "Selecciona un tipo",
        type: "select",
        optionsEndpoint: "financial-account-type",
      },
      {
        name: "currencyId",
        label: "Moneda",
        placeholder: "Selecciona una moneda",
        type: "select",
        optionsEndpoint: "currency",
        optionLabel: (record) => `${record.code} — ${record.name}`,
      },
    ],
    columns: [
      { label: "Titular", render: (record) => record.accountHolder?.name },
      {
        label: "Tipo de cuenta",
        render: (record) => record.financialAccountType?.name,
      },
      {
        label: "Moneda",
        render: (record) =>
          record.currency
            ? `${record.currency.code} — ${record.currency.name}`
            : undefined,
      },
      {
        label: "Estado",
        render: (record) => (record.isActive ? "Activa" : "Inactiva"),
      },
    ],
    emptyOptionsHint:
      "Primero agrega al menos un titular, tipo de cuenta y moneda.",
  },
  currency: {
    label: "Activos Financieros",
    singular: "activo financiero",
    plural: "activos financieros",
    endpoint: "currency",
    icon: "AF",
    fields: [
      {
        name: "currencyTypeId",
        label: "Tipo de moneda",
        placeholder: "Selecciona un tipo",
        type: "select",
        optionsEndpoint: "currency-type",
      },
      { name: "code", label: "Código", placeholder: "Ej. ARS" },
      { name: "name", label: "Nombre", placeholder: "Ej. Peso argentino" },
      { name: "symbol", label: "Símbolo", placeholder: "Ej. $" },
    ],
    columns: [
      { label: "Nombre", render: (record) => record.name },
      {
        label: "Código",
        render: (record) => <span className="code-pill">{record.code}</span>,
      },
      { label: "Símbolo", render: (record) => record.symbol },
      {
        label: "Tipo",
        render: (record) => record.currencyType?.name ?? "—",
      },
      {
        label: "Cotización USD",
        render: (record) => (
          <QuoteFreshnessIndicator
            date={record.usdQuoteDate}
            freshDays={1}
            notRequired={["ARS", "USD"].includes(
              record.code?.toUpperCase() ?? "",
            )}
            warningDays={7}
          />
        ),
      },
    ],
    emptyOptionsHint:
      "Primero agrega un tipo de moneda para poder registrar monedas.",
  },
  "currency-type": {
    label: "Currency Type",
    singular: "tipo de moneda",
    plural: "tipos de moneda",
    endpoint: "currency-type",
    icon: "CT",
    fields: [{ name: "name", label: "Nombre", placeholder: "Ej. Fiat" }],
    columns: [{ label: "Nombre", render: (record) => record.name }],
  },
  category: {
    label: "Category",
    singular: "categoría",
    plural: "categorías",
    endpoint: "category",
    icon: "CA",
    fields: [
      { name: "name", label: "Nombre", placeholder: "Ej. Alimentos y bebidas" },
    ],
    columns: [{ label: "Nombre", render: (record) => record.name }],
  },
};

const entityOrder: EntityKey[] = [
  "account-holder",
  "financial-account-type",
  "financial-account",
  "currency",
  "currency-type",
  "category",
];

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

type MonthlyBalancePoint = {
  month: string;
  ars: number | null;
  usd: number | null;
  missingRates: string[];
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
const reportMonthFormat = new Intl.DateTimeFormat("es-AR", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const reportCompactAmountFormat = new Intl.NumberFormat("es-AR", {
  notation: "compact",
  maximumFractionDigits: 1,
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

function getLocalDateInputValue() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function getArgentinaDateInputValue() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatOriginBalance(account: FinancialAccountBalance) {
  return `${originBalanceFormat.format(account.balance)} ${account.currency.code}`;
}

function reportMonthDate(month: string) {
  return new Date(`${month}-01T00:00:00.000Z`);
}

function formatReportAmount(amount: number | null, currency: "ars" | "usd") {
  if (amount === null) return "—";
  const prefix = currency === "ars" ? "$" : "U$S";
  return `${prefix} ${formatDashboardAmount(amount)}`;
}

function MonthlyVariationCell({
  current,
  previous,
  currency,
}: {
  current: number | null;
  previous: number | null;
  currency: "ars" | "usd";
}) {
  if (current === null || previous === null) {
    return (
      <span className="report-variation report-variation-unavailable">—</span>
    );
  }

  const difference = current - previous;
  const percentage =
    previous === 0 ? null : (difference / Math.abs(previous)) * 100;
  const direction =
    difference > 0 ? "positive" : difference < 0 ? "negative" : "neutral";
  const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
  const formattedPercentage =
    percentage === null
      ? "—"
      : `${sign}${dashboardNumberFormat.format(Math.abs(percentage))}%`;

  return (
    <span className={`report-variation report-variation-${direction}`}>
      <strong>
        {sign}
        {formatReportAmount(Math.abs(difference), currency)}
      </strong>
      <small>{formattedPercentage}</small>
    </span>
  );
}

function MonthlyBalanceChart({
  points,
  currency,
}: {
  points: MonthlyBalancePoint[];
  currency: "ars" | "usd";
}) {
  const width = 760;
  const height = 280;
  const padding = { top: 24, right: 24, bottom: 56, left: 76 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const values = points
    .map((point) => point[currency])
    .filter((value): value is number => value !== null);
  const maxValue = Math.max(...values, 1);
  const pointsSpan = Math.min(chartWidth, (points.length - 1) * 70);
  const xForPoint = (index: number) =>
    padding.left +
    (points.length === 1 ? 0 : (index / (points.length - 1)) * pointsSpan);
  const linePath = points
    .map((point, index) => {
      const value = point[currency];
      if (value === null) return "";
      const x = xForPoint(index);
      const y = padding.top + (1 - value / maxValue) * chartHeight;
      const previousHasValue =
        index > 0 && points[index - 1][currency] !== null;
      return `${previousHasValue ? "L" : "M"} ${x} ${y}`;
    })
    .filter(Boolean)
    .join(" ");
  const labelInterval = Math.max(1, Math.ceil(points.length / 6));

  return (
    <article className="report-chart-card panel">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">EVOLUCIÓN MENSUAL</div>
          <h2>{currency === "ars" ? "En pesos" : "En dólares"}</h2>
        </div>
      </div>
      {values.length === 0 ? (
        <p className="report-chart-empty">
          No hay valores disponibles por falta de cotizaciones para estos
          cierres.
        </p>
      ) : (
        <div className="report-chart-scroll">
          <svg
            aria-label={`Evolución mensual de saldos en ${currency === "ars" ? "pesos" : "dólares"}`}
            className="report-chart"
            role="img"
            viewBox={`0 0 ${width} ${height}`}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
              const y = padding.top + (1 - fraction) * chartHeight;
              const amount = maxValue * fraction;
              return (
                <g key={fraction}>
                  <line
                    className="report-chart-gridline"
                    x1={padding.left}
                    x2={width - padding.right}
                    y1={y}
                    y2={y}
                  />
                  <text
                    className="report-chart-axis-label"
                    textAnchor="end"
                    x={padding.left - 10}
                    y={y + 4}
                  >
                    {currency === "ars" ? "$" : "U$S"}{" "}
                    {reportCompactAmountFormat.format(amount)}
                  </text>
                </g>
              );
            })}
            <path className="report-chart-line" d={linePath} />
            {points.map((point, index) => {
              const value = point[currency];
              if (value === null) return null;
              const x = xForPoint(index);
              const y = padding.top + (1 - value / maxValue) * chartHeight;
              const monthLabel = reportMonthFormat.format(
                reportMonthDate(point.month),
              );
              return (
                <g key={point.month}>
                  <circle className="report-chart-point" cx={x} cy={y} r={4}>
                    <title>
                      {monthLabel}: {formatReportAmount(value, currency)}
                    </title>
                  </circle>
                  {(index % labelInterval === 0 ||
                    index === points.length - 1) && (
                    <text
                      className="report-chart-axis-label"
                      textAnchor="middle"
                      x={x}
                      y={height - 20}
                    >
                      {monthLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </article>
  );
}

function MonthlyBalancesReport() {
  const [points, setPoints] = useState<MonthlyBalancePoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadReport() {
      setIsLoading(true);
      try {
        const result = await request<{ points: MonthlyBalancePoint[] }>(
          "financial-account/reports/monthly-balances",
        );
        if (!cancelled) {
          setPoints(result.points);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudo cargar la evolución mensual de saldos.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadReport();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  return (
    <>
      <section className="page-heading report-heading">
        <div>
          <div className="eyebrow">REPORTES</div>
          <h1>Evolución Mensual de Saldos</h1>
          <p>Consulta el valor de tus cuentas al cierre de cada mes.</p>
        </div>
        <span className="record-count">CIERRES MENSUALES</span>
      </section>

      <div className="dashboard-rate-note report-note">
        <span className="note-icon" aria-hidden="true">
          i
        </span>
        <span>
          Se incluyen meses completos hasta el mes anterior. Los saldos se
          calculan con los movimientos registrados hasta el último día de cada
          mes y se convierten usando las últimas cotizaciones disponibles a esa
          fecha. Si falta una cotización, el valor correspondiente se muestra
          como no disponible.
        </span>
      </div>

      {error && (
        <div className="alert alert-error dashboard-error" role="alert">
          <span className="alert-icon">!</span>
          <span>{error}</span>
          <button
            className="dashboard-retry"
            onClick={() => setRetryKey((key) => key + 1)}
            type="button"
          >
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="report-state panel" role="status">
          <span className="spinner" />
          Calculando cierres mensuales...
        </div>
      ) : points.length === 0 && !error ? (
        <div className="report-state panel">
          Todavía no hay movimientos de meses cerrados para mostrar.
        </div>
      ) : (
        <>
          <section
            className="report-chart-grid"
            aria-label="Gráficos de saldos"
          >
            <MonthlyBalanceChart currency="ars" points={points} />
            <MonthlyBalanceChart currency="usd" points={points} />
          </section>

          <section className="report-table-panel panel">
            <div className="panel-heading">
              <div>
                <div className="panel-kicker">DETALLE</div>
                <h2>Cierres por mes</h2>
                <p>Saldos totales y variación respecto del mes anterior.</p>
              </div>
              <span className="record-count">{points.length} meses</span>
            </div>
            <div className="table-scroll">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Mes de cierre</th>
                    <th>Saldo en pesos</th>
                    <th>Variación pesos</th>
                    <th>Saldo en dólares</th>
                    <th>Variación dólares</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point, index) => {
                    const previousPoint = points[index - 1];
                    const missingRates =
                      point.missingRates.length > 0
                        ? `Falta cotización: ${point.missingRates.join(", ")}`
                        : undefined;
                    return (
                      <tr key={point.month}>
                        <td>
                          {reportMonthFormat.format(
                            reportMonthDate(point.month),
                          )}
                        </td>
                        <td
                          className="report-table-amount"
                          title={missingRates}
                        >
                          {formatReportAmount(point.ars, "ars")}
                          {point.ars === null && missingRates && (
                            <small>{missingRates}</small>
                          )}
                        </td>
                        <td className="report-table-variation">
                          <MonthlyVariationCell
                            current={point.ars}
                            currency="ars"
                            previous={previousPoint?.ars ?? null}
                          />
                        </td>
                        <td
                          className="report-table-amount"
                          title={missingRates}
                        >
                          {formatReportAmount(point.usd, "usd")}
                          {point.usd === null && missingRates && (
                            <small>{missingRates}</small>
                          )}
                        </td>
                        <td className="report-table-variation">
                          <MonthlyVariationCell
                            current={point.usd}
                            currency="usd"
                            previous={previousPoint?.usd ?? null}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function blurNumberInputOnWheel(event: ReactWheelEvent<HTMLDivElement>) {
  const target = event.target;
  if (
    target instanceof HTMLInputElement &&
    target.type === "number" &&
    target === document.activeElement
  ) {
    target.blur();
  }
}

function Dashboard({
  onAddBlueDollarRate,
}: {
  onAddBlueDollarRate: () => void;
}) {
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
      {import.meta.env.DEV && (
        <aside
          className="development-banner"
          aria-label="Entorno de desarrollo"
        >
          <span className="development-banner-label">DEVELOP</span>
          <span>Base de datos separada de la AppImage publicada.</span>
        </aside>
      )}
      <section className="dashboard-heading">
        <div>
          <div className="eyebrow">RESUMEN GENERAL</div>
          <h1>Tu patrimonio, de un vistazo</h1>
          <p>Un resumen de tus saldos y cuentas financieras.</p>
        </div>
        <span
          className={`dashboard-data-badge${error ? " dashboard-data-badge-error" : ""}`}
        >
          <span className="status-dot" />
          {isLoading
            ? "CARGANDO SALDOS"
            : valuationLabel
              ? `VALUADO ${valuationLabel}`
              : "SALDOS NO DISPONIBLES"}
        </span>
      </section>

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

      {error && (
        <div className="alert alert-error dashboard-error" role="alert">
          <span className="alert-icon">!</span>
          <span>{error}</span>
          <button className="dashboard-retry" onClick={retryLoad} type="button">
            Reintentar
          </button>
        </div>
      )}

      <section className="balance-grid" aria-label="Saldos totales">
        <article className="balance-card balance-card-ars">
          <div className="balance-card-top">
            <span className="balance-card-label">Saldo total en pesos</span>
            <span className="balance-card-icon">$</span>
          </div>
          <strong className="balance-card-value">
            {isLoading
              ? "Cargando..."
              : data
                ? `$ ${formatDashboardAmount(data.totals.ars)}`
                : "—"}
          </strong>
          <span className="balance-card-caption">
            Equivalente total en pesos
          </span>
        </article>
        <article className="balance-card balance-card-usd">
          <div className="balance-card-top">
            <span className="balance-card-label">Saldo total en dólares</span>
            <span className="balance-card-icon">U$S</span>
          </div>
          <strong className="balance-card-value">
            {isLoading
              ? "Cargando..."
              : data
                ? `U$S ${formatDashboardAmount(data.totals.usd)}`
                : "—"}
          </strong>
          <span className="balance-card-caption">
            Equivalente total en dólares
          </span>
        </article>
      </section>

      <div className="dashboard-rate-note dashboard-caveat-note">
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
        className="dashboard-blue-rate"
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
        <div className="dashboard-blue-rate-actions">
          {isLoading ? (
            <span className="quote-freshness quote-freshness-not-required">
              <span className="quote-freshness-dot" aria-hidden="true" />
              Consultando...
            </span>
          ) : blueDollarRateError ? (
            <span className="dashboard-blue-rate-error" role="alert">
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
            className="dashboard-rate-action"
            onClick={onAddBlueDollarRate}
            type="button"
          >
            Cargar cotización
          </button>
        </div>
      </section>

      <section
        className="accounts-panel panel"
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
          <table className="dashboard-accounts-table">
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
                  <td className="dashboard-table-state" colSpan={5}>
                    <span className="spinner" />
                    Cargando saldos de cuentas...
                  </td>
                </tr>
              ) : accountsByUsdBalance.length ? (
                accountsByUsdBalance.map((account) => (
                  <tr key={account.financialAccountId}>
                    <td>
                      <div className="dashboard-account-identity">
                        <span className="dashboard-account-icon">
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
                      <span className="dashboard-currency-name">
                        {account.currency.name}
                      </span>
                    </td>
                    <td className="dashboard-amount">
                      {formatOriginBalance(account)}
                    </td>
                    <td className="dashboard-amount">
                      <strong>
                        $ {formatDashboardAmount(account.balanceArs)}
                      </strong>
                    </td>
                    <td className="dashboard-amount">
                      <strong>
                        U$S {formatDashboardAmount(account.balanceUsd)}
                      </strong>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="dashboard-table-state" colSpan={5}>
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
                  <td className="dashboard-amount">
                    <strong>$ {formatDashboardAmount(data.totals.ars)}</strong>
                  </td>
                  <td className="dashboard-amount">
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

function BlueDollarRatePage() {
  const todayDate = getArgentinaDateInputValue();
  const [date, setDate] = useState(todayDate);
  const [usdArsBuy, setUsdArsBuy] = useState("");
  const [todayRate, setTodayRate] = useState<BlueDollarRate | null>(null);
  const [isLoadingTodayRate, setIsLoadingTodayRate] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const isEditingTodayRate = date === todayDate && todayRate !== null;

  useEffect(() => {
    let cancelled = false;

    async function loadTodayRate() {
      setIsLoadingTodayRate(true);
      setLoadError(null);
      try {
        const rates = await request<BlueDollarRate[]>("blue-dollar-rate");
        if (cancelled) return;
        const currentRate =
          rates.find((rate) => rate.date.slice(0, 10) === todayDate) ?? null;
        setTodayRate(currentRate);
        if (currentRate) setUsdArsBuy(String(currentRate.usdArsBuy));
      } catch (loadFailure) {
        if (!cancelled) {
          setLoadError(
            loadFailure instanceof Error
              ? loadFailure.message
              : "No se pudo consultar la cotización del dólar blue de hoy.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingTodayRate(false);
      }
    }

    void loadTodayRate();
    return () => {
      cancelled = true;
    };
  }, [todayDate]);

  async function saveBlueDollarRate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rate = Number(usdArsBuy);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError("La cotización debe ser mayor que cero.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const rateToUpdate = date === todayDate ? todayRate : null;
      const savedRate = await request<BlueDollarRate>(
        rateToUpdate
          ? `blue-dollar-rate/${rateToUpdate.id}`
          : "blue-dollar-rate",
        {
          method: rateToUpdate ? "PATCH" : "POST",
          body: JSON.stringify({ date, usdArsBuy: rate }),
        },
      );
      if (date === todayDate) setTodayRate(savedRate);
      setDate(todayDate);
      setUsdArsBuy(
        date === todayDate
          ? String(savedRate.usdArsBuy)
          : todayRate
            ? String(todayRate.usdArsBuy)
            : "",
      );
      setNotice(
        rateToUpdate
          ? "Se actualizó la cotización del dólar blue de hoy."
          : "Se cargó la cotización del dólar blue.",
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo cargar la cotización del dólar blue.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">COTIZACIONES</div>
          <h1>Dólar blue</h1>
          <p>
            Carga la cotización de compra en pesos por cada dólar para la fecha
            indicada.
          </p>
        </div>
      </section>

      <section className="blue-rate-entry-layout">
        <aside className="form-panel panel">
          <div className="form-heading">
            <div className="form-heading-icon" aria-hidden="true">
              U$S
            </div>
            <div>
              <div className="panel-kicker">
                {isEditingTodayRate ? "COTIZACIÓN DE HOY" : "NUEVA COTIZACIÓN"}
              </div>
              <h2>
                {isEditingTodayRate ? "Editar dólar blue" : "Cargar dólar blue"}
              </h2>
            </div>
          </div>
          <p className="form-intro">
            El valor ingresado se usará para convertir los saldos entre pesos y
            dólares.
          </p>

          {loadError && (
            <div className="alert alert-error" role="alert">
              <span className="alert-icon">!</span>
              <span>
                No se pudo consultar la cotización de hoy: {loadError}
              </span>
            </div>
          )}
          {error && (
            <div className="alert alert-error" role="alert">
              <span className="alert-icon">!</span>
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="alert alert-success" role="status">
              <span className="alert-icon">✓</span>
              <span>{notice}</span>
            </div>
          )}

          <form
            className="admin-form"
            onSubmit={(event) => void saveBlueDollarRate(event)}
          >
            <label className="form-field">
              <span>
                Fecha
                <span className="required-mark"> *</span>
              </span>
              <input
                disabled={isLoadingTodayRate}
                onChange={(event) => {
                  const nextDate = event.target.value;
                  setDate(nextDate);
                  setUsdArsBuy(
                    nextDate === todayDate && todayRate
                      ? String(todayRate.usdArsBuy)
                      : "",
                  );
                  setError(null);
                  setNotice(null);
                }}
                required
                type="date"
                value={date}
              />
            </label>
            <label className="form-field">
              <span>
                Dólar blue compra (ARS por USD)
                <span className="required-mark"> *</span>
              </span>
              <input
                disabled={isLoadingTodayRate || Boolean(loadError)}
                min="0"
                onChange={(event) => setUsdArsBuy(event.target.value)}
                placeholder="Ej. 1450"
                required
                step="any"
                type="number"
                value={usdArsBuy}
              />
            </label>
            <button
              className="submit-button"
              disabled={isSaving || isLoadingTodayRate || Boolean(loadError)}
              type="submit"
            >
              {isSaving ? <span className="button-spinner" /> : <span>+</span>}
              {isSaving
                ? "Guardando..."
                : isEditingTodayRate
                  ? "Actualizar cotización"
                  : "Guardar cotización"}
            </button>
          </form>

          <div className="form-note">
            <span className="note-icon" aria-hidden="true">
              i
            </span>
            <span>
              Debe ingresarse una cotización positiva. Solo se puede editar la
              cotización del día actual.
            </span>
          </div>
        </aside>
      </section>
    </>
  );
}

function DollarCurrencyQuotesPage() {
  const [currencies, setCurrencies] = useState<DollarQuoteCurrency[]>([]);
  const [quotes, setQuotes] = useState<DollarCurrencyQuote[]>([]);
  const [currencyId, setCurrencyId] = useState("");
  const todayDate = getArgentinaDateInputValue();
  const [date, setDate] = useState(todayDate);
  const [usdValue, setUsdValue] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [currencyRecords, quoteRecords] = await Promise.all([
          request<DollarQuoteCurrency[]>("currency"),
          request<DollarCurrencyQuote[]>("dollar-currency-quote"),
        ]);
        if (cancelled) return;

        setCurrencies(
          currencyRecords.filter(
            (currency) => !["ARS", "USD"].includes(currency.code.toUpperCase()),
          ),
        );
        setQuotes(quoteRecords);
      } catch (loadFailure) {
        if (!cancelled) {
          setLoadError(
            loadFailure instanceof Error
              ? loadFailure.message
              : "No se pudieron cargar las cotizaciones.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const latestQuotes = useMemo(() => {
    const latestByCurrency = new Map<string, DollarCurrencyQuote>();
    for (const quote of quotes) {
      const current = latestByCurrency.get(quote.currencyId);
      if (
        !current ||
        new Date(quote.date).getTime() > new Date(current.date).getTime()
      ) {
        latestByCurrency.set(quote.currencyId, quote);
      }
    }
    return latestByCurrency;
  }, [quotes]);

  const selectedCurrency = currencies.find(
    (currency) => currency.id === currencyId,
  );
  const selectedDateQuote = quotes.find(
    (quote) =>
      quote.currencyId === currencyId && quote.date.slice(0, 10) === date,
  );
  const quoteToUpdate =
    date === todayDate && selectedDateQuote ? selectedDateQuote : null;
  const duplicateQuote = Boolean(selectedDateQuote && !quoteToUpdate);

  async function addQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(usdValue);
    if (!selectedCurrency) {
      setError("Selecciona un activo financiero.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError("El valor de la cotización debe ser mayor que cero.");
      return;
    }
    if (duplicateQuote) {
      setError("Ya existe una cotización para este activo y esta fecha.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const quote = await request<DollarCurrencyQuote>(
        quoteToUpdate
          ? `dollar-currency-quote/${quoteToUpdate.id}`
          : "dollar-currency-quote",
        {
          method: quoteToUpdate ? "PATCH" : "POST",
          body: JSON.stringify({ currencyId, date, usdValue: value }),
        },
      );
      setQuotes((current) => {
        const updatedQuotes = quoteToUpdate
          ? current.map((currentQuote) =>
              currentQuote.id === quote.id ? quote : currentQuote,
            )
          : [quote, ...current];
        return updatedQuotes.sort(
          (left, right) =>
            new Date(right.date).getTime() - new Date(left.date).getTime(),
        );
      });
      if (!quoteToUpdate) {
        setCurrencyId("");
        setUsdValue("");
      } else {
        setUsdValue(String(quote.usdValue));
      }
      setNotice(
        quoteToUpdate
          ? `Se actualizó la cotización USD de hoy para ${selectedCurrency.code}.`
          : `Se cargó la cotización USD para ${selectedCurrency.code}.`,
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo cargar la cotización USD.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">COTIZACIONES</div>
          <h1>Cotizaciones USD de activos</h1>
          <p>
            Registra el valor en dólares de una unidad de cada activo
            financiero. ARS y USD usan sus propias reglas de conversión.
          </p>
        </div>
      </section>

      <section className="usd-quote-layout">
        <aside className="form-panel panel">
          <div className="form-heading">
            <div className="form-heading-icon" aria-hidden="true">
              USD
            </div>
            <div>
              <div className="panel-kicker">
                {quoteToUpdate ? "COTIZACIÓN DE HOY" : "NUEVA COTIZACIÓN"}
              </div>
              <h2>
                {quoteToUpdate
                  ? "Editar valor por unidad"
                  : "Cargar valor por unidad"}
              </h2>
            </div>
          </div>
          <p className="form-intro">
            El importe debe expresar cuántos dólares vale una unidad del activo
            seleccionado.
          </p>

          {error && (
            <div className="alert alert-error" role="alert">
              <span className="alert-icon">!</span>
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="alert alert-success" role="status">
              <span className="alert-icon">✓</span>
              <span>{notice}</span>
            </div>
          )}

          <form
            className="admin-form"
            onSubmit={(event) => void addQuote(event)}
          >
            <label className="form-field">
              <span>
                Activo financiero<span className="required-mark"> *</span>
              </span>
              <select
                disabled={isLoading || currencies.length === 0}
                onChange={(event) => {
                  const nextCurrencyId = event.target.value;
                  setCurrencyId(nextCurrencyId);
                  const matchingQuote = quotes.find(
                    (quote) =>
                      quote.currencyId === nextCurrencyId &&
                      quote.date.slice(0, 10) === date,
                  );
                  setUsdValue(
                    matchingQuote && date === todayDate
                      ? String(matchingQuote.usdValue)
                      : "",
                  );
                  setError(null);
                  setNotice(null);
                }}
                required
                value={currencyId}
              >
                <option disabled value="">
                  {isLoading
                    ? "Cargando activos..."
                    : currencies.length === 0
                      ? "No hay activos disponibles"
                      : "Selecciona un activo"}
                </option>
                {currencies.map((currency) => (
                  <option key={currency.id} value={currency.id}>
                    {currency.code} — {currency.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>
                Fecha de vigencia<span className="required-mark"> *</span>
              </span>
              <input
                onChange={(event) => {
                  const nextDate = event.target.value;
                  setDate(nextDate);
                  const matchingQuote = quotes.find(
                    (quote) =>
                      quote.currencyId === currencyId &&
                      quote.date.slice(0, 10) === nextDate,
                  );
                  setUsdValue(
                    matchingQuote && nextDate === todayDate
                      ? String(matchingQuote.usdValue)
                      : "",
                  );
                  setError(null);
                  setNotice(null);
                }}
                required
                type="date"
                value={date}
              />
            </label>
            <label className="form-field">
              <span>
                Valor por unidad (USD)
                <span className="required-mark"> *</span>
              </span>
              <input
                min="0"
                onChange={(event) => setUsdValue(event.target.value)}
                placeholder="Ej. 65000"
                required
                step="any"
                type="number"
                value={usdValue}
              />
            </label>
            {duplicateQuote && (
              <div className="field-hint">
                Ya hay una cotización para este activo en esa fecha. Solo se
                pueden editar cotizaciones del día actual.
              </div>
            )}
            {currencies.length === 0 && !isLoading && !loadError && (
              <div className="field-hint">
                Agrega primero un activo financiero distinto de ARS o USD.
              </div>
            )}
            <button
              className="submit-button"
              disabled={
                isLoading ||
                isSaving ||
                Boolean(loadError) ||
                currencies.length === 0 ||
                duplicateQuote
              }
              type="submit"
            >
              {isSaving ? <span className="button-spinner" /> : <span>+</span>}
              {isSaving
                ? "Guardando..."
                : quoteToUpdate
                  ? "Actualizar cotización"
                  : "Guardar cotización"}
            </button>
          </form>

          <div className="form-note">
            <span className="note-icon" aria-hidden="true">
              i
            </span>
            <span>
              La cotización debe ser positiva. Solo se puede editar la del día
              actual.
            </span>
          </div>
        </aside>

        <section className="records-panel panel usd-quote-status-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">ESTADO</div>
              <h2>Última cotización por activo</h2>
              <p>
                Se muestra el valor más reciente registrado para cada activo.
              </p>
            </div>
            <div className="record-count">
              {currencies.length}{" "}
              {currencies.length === 1 ? "activo" : "activos"}
            </div>
          </div>

          <div className="table-toolbar">
            {loadError && (
              <div className="alert alert-error quote-load-error" role="alert">
                <span className="alert-icon">!</span>
                <span>{loadError}</span>
              </div>
            )}
            <button
              aria-label="Actualizar cotizaciones"
              className="icon-button refresh-button"
              disabled={isLoading}
              onClick={() => setRefreshKey((key) => key + 1)}
              type="button"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M16.2 8A6.5 6.5 0 0 0 4.8 5.5L3.5 7" />
                <path d="M3.5 3.8V7h3.2M3.8 12A6.5 6.5 0 0 0 15.2 14.5l1.3-1.5" />
                <path d="M16.5 16.2V13h-3.2" />
              </svg>
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Valor por unidad</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td className="table-state" colSpan={5}>
                      <span className="spinner" />
                      Cargando cotizaciones...
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td className="table-state empty-state" colSpan={5}>
                      No se pudieron cargar las cotizaciones.
                    </td>
                  </tr>
                ) : currencies.length === 0 ? (
                  <tr>
                    <td className="table-state empty-state" colSpan={5}>
                      No hay activos que requieran una cotización USD manual.
                    </td>
                  </tr>
                ) : (
                  currencies.map((currency) => {
                    const quote = latestQuotes.get(currency.id);
                    const currentDayQuote = quotes.find(
                      (item) =>
                        item.currencyId === currency.id &&
                        item.date.slice(0, 10) === todayDate,
                    );
                    return (
                      <tr key={currency.id}>
                        <td>
                          <strong>{currency.code}</strong> — {currency.name}
                        </td>
                        <td>
                          {quote
                            ? `${originBalanceFormat.format(quote.usdValue)} USD`
                            : "—"}
                        </td>
                        <td>
                          {quote
                            ? quoteDateFormat.format(new Date(quote.date))
                            : "—"}
                        </td>
                        <td>
                          <QuoteFreshnessIndicator
                            date={quote?.date}
                            freshDays={1}
                            warningDays={7}
                          />
                        </td>
                        <td>
                          {currentDayQuote && (
                            <button
                              aria-label={`Editar cotización de ${currency.code}`}
                              className="edit-button"
                              disabled={isSaving}
                              onClick={() => {
                                setCurrencyId(currency.id);
                                setDate(todayDate);
                                setUsdValue(String(currentDayQuote.usdValue));
                                setError(null);
                                setNotice(null);
                              }}
                              title="Editar cotización de hoy"
                              type="button"
                            >
                              <svg viewBox="0 0 20 20" aria-hidden="true">
                                <path d="m13.8 3.2 3 3-9.5 9.5-4 .9.9-4z" />
                                <path d="m11.9 5.1 3 3" />
                              </svg>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            Cotizaciones guardadas: <strong>{quotes.length}</strong>
          </div>
        </section>
      </section>
    </>
  );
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

type MovementKind = "expense" | "income" | "adjustment" | "transfer" | "sale";

type MovementAccountOption = {
  id: string;
  accountHolder: { name: string };
  financialAccountType: { name: string };
  currency: { id: string; code: string; name: string };
  isActive: boolean;
};

type AccountMovement = {
  id: string;
  date: string;
  amount: number;
  operationId: string | null;
  description: string | null;
  movementType: { code: string; name: string };
  expense: { name: string; category: { name: string } } | null;
};

type MovementSortField = "date" | "type" | "detail" | "category" | "amount";

type MovementRequestState =
  | {
      requestKey: string;
      status: "success";
      movements: AccountMovement[];
    }
  | {
      requestKey: string;
      status: "error";
      error: string;
    };

type MovementBalanceRequestState =
  | {
      requestKey: string;
      status: "success";
      balance: number;
      currencyCode: string;
    }
  | {
      requestKey: string;
      status: "error";
      error: string;
    };

type CategoryOption = {
  id: string;
  name: string;
};

const movementKinds: {
  value: MovementKind;
  label: string;
  description: string;
}[] = [
  { value: "expense", label: "Gasto", description: "Registrar un egreso" },
  { value: "income", label: "Ingreso", description: "Registrar un ingreso" },
  {
    value: "adjustment",
    label: "Ajuste",
    description: "Corregir el saldo de una cuenta",
  },
  {
    value: "transfer",
    label: "Transferencia",
    description: "Mover entre cuentas",
  },
  { value: "sale", label: "Venta", description: "Vender un activo" },
];

function localDateTimeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function MovementPage() {
  const [kind, setKind] = useState<MovementKind>("expense");
  const [accounts, setAccounts] = useState<MovementAccountOption[] | null>(
    null,
  );
  const [categories, setCategories] = useState<CategoryOption[] | null>(null);
  const [descriptionSuggestions, setDescriptionSuggestions] = useState<
    string[]
  >([]);
  const [
    isSearchingDescriptionSuggestions,
    setIsSearchingDescriptionSuggestions,
  ] = useState(false);
  const [descriptionSuggestionError, setDescriptionSuggestionError] = useState<
    string | null
  >(null);
  const [values, setValues] = useState<Record<string, string>>({
    date: localDateTimeValue(),
  });
  const [isSaving, setIsSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [optionsRetryKey, setOptionsRetryKey] = useState(0);
  const [balanceRequest, setBalanceRequest] =
    useState<MovementBalanceRequestState | null>(null);
  const [balanceRequestRevision, setBalanceRequestRevision] = useState(0);
  const [balanceRetryKey, setBalanceRetryKey] = useState(0);
  const accountOptions = accounts ?? [];
  const categoryOptions = categories ?? [];
  const isLoadingAccounts = accounts === null && !accountError;
  const isLoadingCategories =
    kind === "expense" && categories === null && !categoryError;

  useEffect(() => {
    let cancelled = false;

    async function loadAccounts() {
      try {
        const result =
          await request<MovementAccountOption[]>("financial-account");
        if (!cancelled) setAccounts(result);
      } catch (loadError) {
        if (!cancelled) {
          setAccounts(null);
          setAccountError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudieron cargar las cuentas financieras.",
          );
        }
      }
    }

    void loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [optionsRetryKey]);

  useEffect(() => {
    if (kind !== "expense" || categories !== null) return;

    let cancelled = false;

    async function loadCategories() {
      try {
        const result = await request<CategoryOption[]>("category");
        if (!cancelled) setCategories(result);
      } catch (loadError) {
        if (!cancelled) {
          setCategories(null);
          setCategoryError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudieron cargar las categorías.",
          );
        }
      }
    }

    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, [categories, kind, optionsRetryKey]);

  useEffect(() => {
    const query =
      kind === "income"
        ? (values.description ?? "").trim()
        : (values.name ?? "").trim();
    if ((kind !== "expense" && kind !== "income") || query.length < 2) {
      setDescriptionSuggestions([]);
      setIsSearchingDescriptionSuggestions(false);
      setDescriptionSuggestionError(null);
      return;
    }

    const controller = new AbortController();
    const suggestionEndpoint =
      kind === "expense"
        ? "expense/suggestions"
        : "movement/income/suggestions";
    setDescriptionSuggestions([]);
    setIsSearchingDescriptionSuggestions(true);
    setDescriptionSuggestionError(null);

    const timeout = window.setTimeout(() => {
      void request<string[]>(
        `${suggestionEndpoint}?q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      )
        .then((suggestions) =>
          setDescriptionSuggestions(
            suggestions.filter(
              (suggestion) =>
                suggestion.trim().toLocaleLowerCase() !==
                query.toLocaleLowerCase(),
            ),
          ),
        )
        .catch((searchError: unknown) => {
          if (!controller.signal.aborted) {
            setDescriptionSuggestionError(
              searchError instanceof Error
                ? searchError.message
                : "No se pudieron buscar descripciones anteriores.",
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSearchingDescriptionSuggestions(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [kind, values.description, values.name]);

  const balanceAccountId =
    kind === "expense"
      ? (values.financialAccountId ?? "")
      : kind === "adjustment"
        ? (values.financialAccountId ?? "")
        : kind === "transfer" || kind === "sale"
          ? (values.sourceFinancialAccountId ?? "")
          : "";
  const balanceRequestKey = `${kind}:${balanceAccountId}:${balanceRequestRevision}:${balanceRetryKey}`;

  useEffect(() => {
    if (!balanceAccountId) return;

    let cancelled = false;

    async function loadBalance() {
      try {
        const result = await request<{
          balance: number;
          currency: { code: string };
        }>(`financial-account/${encodeURIComponent(balanceAccountId)}/balance`);
        if (!cancelled) {
          setBalanceRequest({
            requestKey: balanceRequestKey,
            status: "success",
            balance: result.balance,
            currencyCode: result.currency.code,
          });
        }
      } catch (loadError) {
        if (!cancelled) {
          setBalanceRequest({
            requestKey: balanceRequestKey,
            status: "error",
            error:
              loadError instanceof Error
                ? loadError.message
                : "No se pudo consultar el saldo de la cuenta.",
          });
        }
      }
    }

    void loadBalance();
    return () => {
      cancelled = true;
    };
  }, [balanceAccountId, balanceRequestKey]);

  const currentBalanceRequest =
    balanceRequest?.requestKey === balanceRequestKey ? balanceRequest : null;
  const sourceAccount = accountOptions.find(
    (account) => account.id === values.sourceFinancialAccountId,
  );
  const selectedAccount = accountOptions.find(
    (account) => account.id === values.financialAccountId,
  );
  const destinationAccounts = accountOptions.filter((account) => {
    if (account.id === values.sourceFinancialAccountId) return false;
    if (!sourceAccount) return true;
    return kind === "transfer"
      ? account.currency.id === sourceAccount.currency.id
      : account.currency.id !== sourceAccount.currency.id;
  });
  const availableBalance =
    currentBalanceRequest?.status === "success"
      ? currentBalanceRequest.balance
      : null;
  const balanceError =
    currentBalanceRequest?.status === "error"
      ? currentBalanceRequest.error
      : null;
  const isLoadingBalance = balanceAccountId !== "" && !currentBalanceRequest;
  const debitAmountInput =
    kind === "sale" ? (values.sourceAmount ?? "") : (values.amount ?? "");
  const debitAmount = Math.abs(Number(debitAmountInput));
  const isInsufficientBalance =
    availableBalance !== null &&
    (kind !== "adjustment" || Number(values.amount) < 0) &&
    debitAmountInput.trim() !== "" &&
    Number.isFinite(debitAmount) &&
    debitAmount > availableBalance;
  const requiresBalanceValidation =
    kind !== "adjustment" || Number(values.amount) < 0;
  const isInvalidAdjustmentAmount =
    kind === "adjustment" &&
    (values.amount?.trim() === "" ||
      !Number.isFinite(Number(values.amount)) ||
      Number(values.amount) === 0);
  const canSubmit =
    !isSaving &&
    !isLoadingAccounts &&
    !accountError &&
    accountOptions.length > 0 &&
    !isInvalidAdjustmentAmount &&
    (kind !== "expense" ||
      (!isLoadingCategories && !categoryError && categoryOptions.length > 0)) &&
    (!["transfer", "sale"].includes(kind) ||
      (sourceAccount !== undefined &&
        destinationAccounts.some(
          (account) => account.id === values.destinationFinancialAccountId,
        ))) &&
    (!requiresBalanceValidation ||
      balanceAccountId === "" ||
      (!isLoadingBalance &&
        !balanceError &&
        availableBalance !== null &&
        !isInsufficientBalance));

  function updateValue(name: string, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    if (name === "financialAccountId" || name === "sourceFinancialAccountId") {
      setBalanceRequestRevision((revision) => revision + 1);
    }
  }

  function changeKind(nextKind: MovementKind) {
    setKind(nextKind);
    setValues({ date: localDateTimeValue() });
    setBalanceRequestRevision((revision) => revision + 1);
    setSubmitError(null);
    setNotice(null);
  }

  function retryBalance() {
    setBalanceRetryKey((key) => key + 1);
  }

  function retryOptions() {
    setAccounts(null);
    setCategories(null);
    setAccountError(null);
    setCategoryError(null);
    setOptionsRetryKey((key) => key + 1);
  }

  async function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setSubmitError(null);
    setNotice(null);

    const date = new Date(values.date).toISOString();
    let endpoint: string;
    let payload: Record<string, string | number>;

    if (kind === "expense") {
      endpoint = "expense";
      payload = {
        financialAccountId: values.financialAccountId,
        categoryId: values.categoryId,
        name: values.name.trim(),
        amount: Number(values.amount),
        date,
      };
    } else if (kind === "adjustment") {
      endpoint = "movement/adjustment";
      payload = {
        financialAccountId: values.financialAccountId,
        amount: Number(values.amount),
        date,
      };
    } else if (kind === "income") {
      endpoint = "movement/income";
      payload = {
        financialAccountId: values.financialAccountId,
        amount: Number(values.amount),
        date,
        description: values.description.trim(),
      };
    } else if (kind === "transfer") {
      endpoint = "movement/transfer";
      payload = {
        sourceFinancialAccountId: values.sourceFinancialAccountId,
        destinationFinancialAccountId: values.destinationFinancialAccountId,
        amount: Number(values.amount),
        date,
      };
    } else {
      endpoint = "movement/sale";
      payload = {
        sourceFinancialAccountId: values.sourceFinancialAccountId,
        destinationFinancialAccountId: values.destinationFinancialAccountId,
        sourceAmount: Number(values.sourceAmount),
        destinationAmount: Number(values.destinationAmount),
        date,
      };
    }

    try {
      await request(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const label = movementKinds
        .find((item) => item.value === kind)
        ?.label.toLowerCase();
      setNotice(`Se registró el movimiento de ${label}.`);
      setValues({ date: localDateTimeValue() });
      setBalanceRequestRevision((revision) => revision + 1);
    } catch (saveError) {
      setSubmitError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo registrar el movimiento.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const accountLabel = (account: MovementAccountOption) =>
    `${account.accountHolder.name} — ${account.financialAccountType.name} · ${account.currency.code}${account.isActive ? "" : " · Inactiva"}`;

  return (
    <>
      <section className="page-heading movement-heading">
        <div>
          <div className="eyebrow">REGISTRO DE MOVIMIENTOS</div>
          <h1>Registrar movimiento</h1>
          <p>
            Ingresa gastos, ingresos, ajustes, transferencias o ventas en tus
            cuentas.
          </p>
        </div>
      </section>

      <div
        className="movement-kind-list"
        role="group"
        aria-label="Tipo de movimiento"
      >
        {movementKinds.map((item) => (
          <button
            aria-pressed={kind === item.value}
            className={`movement-kind${kind === item.value ? " active" : ""}`}
            key={item.value}
            onClick={() => changeKind(item.value)}
            type="button"
          >
            <strong>{item.label}</strong>
            <span>{item.description}</span>
          </button>
        ))}
      </div>

      <div className="movement-layout">
        <section className="movement-form-panel panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">
                REGISTRO DE{" "}
                {movementKinds
                  .find((item) => item.value === kind)
                  ?.label.toUpperCase()}
              </div>
              <h2>
                {movementKinds.find((item) => item.value === kind)?.label}
              </h2>
              <p>Completa los datos para guardar el movimiento.</p>
            </div>
          </div>

          {accountError && (
            <div className="alert alert-error movement-feedback" role="alert">
              <span className="alert-icon">!</span>
              <span>{accountError}</span>
              <button onClick={retryOptions} type="button">
                Reintentar
              </button>
            </div>
          )}
          {categoryError && kind === "expense" && (
            <div className="alert alert-error movement-feedback" role="alert">
              <span className="alert-icon">!</span>
              <span>{categoryError}</span>
              <button onClick={retryOptions} type="button">
                Reintentar
              </button>
            </div>
          )}
          {submitError && (
            <div className="alert alert-error movement-feedback" role="alert">
              <span className="alert-icon">!</span>
              <span>{submitError}</span>
            </div>
          )}
          {notice && (
            <div
              className="alert alert-success movement-feedback"
              role="status"
            >
              <span className="alert-icon">✓</span>
              <span>{notice}</span>
            </div>
          )}

          <form
            className="movement-form"
            onSubmit={(event) => void submitMovement(event)}
          >
            {kind === "expense" && (
              <>
                <label className="form-field">
                  <span>
                    Descripción<span className="required-mark"> *</span>
                  </span>
                  <input
                    autoComplete="off"
                    list="movement-description-suggestions"
                    maxLength={120}
                    onChange={(event) =>
                      updateValue("name", event.target.value)
                    }
                    placeholder="Ej. Compra de supermercado"
                    required
                    value={values.name ?? ""}
                  />
                  <datalist id="movement-description-suggestions">
                    {descriptionSuggestions.map((suggestion) => (
                      <option key={suggestion} value={suggestion} />
                    ))}
                  </datalist>
                  {isSearchingDescriptionSuggestions && (
                    <span className="movement-suggestion-status" role="status">
                      Buscando gastos anteriores...
                    </span>
                  )}
                  {descriptionSuggestionError && (
                    <span className="movement-suggestion-error" role="alert">
                      No se pudieron buscar descripciones anteriores:{" "}
                      {descriptionSuggestionError}
                    </span>
                  )}
                </label>
                <label className="form-field">
                  <span>
                    Categoría<span className="required-mark"> *</span>
                  </span>
                  <select
                    disabled={
                      isLoadingCategories || categoryOptions.length === 0
                    }
                    onChange={(event) =>
                      updateValue("categoryId", event.target.value)
                    }
                    required
                    value={values.categoryId ?? ""}
                  >
                    <option disabled value="">
                      {isLoadingCategories
                        ? "Cargando categorías..."
                        : "Selecciona una categoría"}
                    </option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {kind === "income" && (
              <label className="form-field">
                <span>
                  Descripción del ingreso
                  <span className="required-mark"> *</span>
                </span>
                <input
                  autoComplete="off"
                  list="movement-description-suggestions"
                  maxLength={120}
                  onChange={(event) =>
                    updateValue("description", event.target.value)
                  }
                  placeholder="Ej. Sueldo, intereses, reintegro"
                  required
                  value={values.description ?? ""}
                />
                <datalist id="movement-description-suggestions">
                  {descriptionSuggestions.map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
                </datalist>
                {isSearchingDescriptionSuggestions && (
                  <span className="movement-suggestion-status" role="status">
                    Buscando ingresos anteriores...
                  </span>
                )}
                {descriptionSuggestionError && (
                  <span className="movement-suggestion-error" role="alert">
                    No se pudieron buscar descripciones anteriores:{" "}
                    {descriptionSuggestionError}
                  </span>
                )}
              </label>
            )}

            {kind === "transfer" || kind === "sale" ? (
              <>
                <label className="form-field">
                  <span>
                    Cuenta de origen<span className="required-mark"> *</span>
                  </span>
                  <select
                    disabled={isLoadingAccounts || accountOptions.length === 0}
                    onChange={(event) => {
                      updateValue(
                        "sourceFinancialAccountId",
                        event.target.value,
                      );
                      updateValue("destinationFinancialAccountId", "");
                    }}
                    required
                    value={values.sourceFinancialAccountId ?? ""}
                  >
                    <option disabled value="">
                      {isLoadingAccounts
                        ? "Cargando cuentas..."
                        : "Selecciona la cuenta de origen"}
                    </option>
                    {accountOptions.map((account) => (
                      <option key={account.id} value={account.id}>
                        {accountLabel(account)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span>
                    Cuenta de destino<span className="required-mark"> *</span>
                  </span>
                  <select
                    disabled={
                      !sourceAccount || destinationAccounts.length === 0
                    }
                    onChange={(event) =>
                      updateValue(
                        "destinationFinancialAccountId",
                        event.target.value,
                      )
                    }
                    required
                    value={values.destinationFinancialAccountId ?? ""}
                  >
                    <option disabled value="">
                      {sourceAccount
                        ? "Selecciona la cuenta de destino"
                        : "Primero selecciona una cuenta de origen"}
                    </option>
                    {destinationAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {accountLabel(account)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <label className="form-field">
                <span>
                  Cuenta financiera<span className="required-mark"> *</span>
                </span>
                <select
                  disabled={isLoadingAccounts || accountOptions.length === 0}
                  onChange={(event) =>
                    updateValue("financialAccountId", event.target.value)
                  }
                  required
                  value={values.financialAccountId ?? ""}
                >
                  <option disabled value="">
                    {isLoadingAccounts
                      ? "Cargando cuentas..."
                      : "Selecciona una cuenta"}
                  </option>
                  {accountOptions.map((account) => (
                    <option key={account.id} value={account.id}>
                      {accountLabel(account)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {kind === "sale" ? (
              <>
                <label className="form-field">
                  <span>
                    Monto vendido ({sourceAccount?.currency.code ?? "origen"})
                    <span className="required-mark"> *</span>
                  </span>
                  <input
                    min="0.00000001"
                    onChange={(event) =>
                      updateValue("sourceAmount", event.target.value)
                    }
                    required
                    step="any"
                    type="number"
                    value={values.sourceAmount ?? ""}
                  />
                </label>
                <label className="form-field">
                  <span>
                    Monto recibido (
                    {accountOptions.find(
                      (account) =>
                        account.id === values.destinationFinancialAccountId,
                    )?.currency.code ?? "destino"}
                    )<span className="required-mark"> *</span>
                  </span>
                  <input
                    min="0.00000001"
                    onChange={(event) =>
                      updateValue("destinationAmount", event.target.value)
                    }
                    required
                    step="any"
                    type="number"
                    value={values.destinationAmount ?? ""}
                  />
                </label>
              </>
            ) : (
              <label className="form-field">
                <span>
                  {kind === "adjustment" ? "Monto del ajuste" : "Monto"}
                  {kind === "transfer" && sourceAccount
                    ? ` (${sourceAccount.currency.code})`
                    : selectedAccount
                      ? ` (${selectedAccount.currency.code})`
                      : ""}
                  <span className="required-mark"> *</span>
                </span>
                <input
                  min={kind === "adjustment" ? undefined : "0.00000001"}
                  onChange={(event) =>
                    updateValue("amount", event.target.value)
                  }
                  placeholder={
                    kind === "adjustment"
                      ? "Positivo suma; negativo resta"
                      : undefined
                  }
                  required
                  step="any"
                  type="number"
                  value={values.amount ?? ""}
                />
              </label>
            )}

            {kind === "adjustment" && (
              <>
                <div className="field-hint movement-hint">
                  Un monto positivo aumenta el saldo; uno negativo lo reduce.
                </div>
                {values.amount?.trim() !== "" &&
                  Number(values.amount) === 0 && (
                    <div
                      className="field-hint movement-hint movement-balance-error"
                      role="alert"
                    >
                      El importe del ajuste debe ser distinto de cero.
                    </div>
                  )}
              </>
            )}

            {balanceAccountId !== "" && isLoadingBalance && (
              <div className="field-hint movement-hint">
                Consultando el saldo de la cuenta...
              </div>
            )}
            {balanceError && (
              <div
                className="field-hint movement-hint movement-balance-error"
                role="alert"
              >
                <span>{balanceError}</span>
                <button onClick={retryBalance} type="button">
                  Reintentar
                </button>
              </div>
            )}
            {availableBalance !== null &&
              currentBalanceRequest?.status === "success" && (
                <div className="field-hint movement-hint">
                  {kind === "adjustment"
                    ? "Saldo actual"
                    : kind === "expense"
                      ? "Saldo disponible"
                      : "Saldo disponible en la cuenta de origen"}
                  : {originBalanceFormat.format(availableBalance)}{" "}
                  {currentBalanceRequest.currencyCode}
                </div>
              )}
            {isInsufficientBalance &&
              availableBalance !== null &&
              currentBalanceRequest?.status === "success" && (
                <div
                  className="field-hint movement-hint movement-balance-error"
                  role="alert"
                >
                  {kind === "adjustment"
                    ? "El ajuste dejaría la cuenta en negativo. "
                    : "El importe supera el saldo disponible de "}
                  {kind === "adjustment" &&
                    `${originBalanceFormat.format(availableBalance)} ${currentBalanceRequest.currencyCode}.`}
                  {kind !== "adjustment" &&
                    `${originBalanceFormat.format(availableBalance)} ${currentBalanceRequest.currencyCode}. No se puede registrar.`}
                </div>
              )}

            <label className="form-field">
              <span>
                Fecha y hora<span className="required-mark"> *</span>
              </span>
              <input
                onChange={(event) => updateValue("date", event.target.value)}
                required
                type="datetime-local"
                value={values.date ?? ""}
              />
            </label>

            {accountOptions.length === 0 &&
              !isLoadingAccounts &&
              !accountError && (
                <div className="field-hint movement-hint">
                  Crea una cuenta financiera en Administración antes de
                  registrar movimientos.
                </div>
              )}
            {kind === "expense" &&
              categoryOptions.length === 0 &&
              !isLoadingCategories &&
              !categoryError && (
                <div className="field-hint movement-hint">
                  Crea una categoría en Administración para poder registrar
                  gastos.
                </div>
              )}
            {kind === "adjustment" && !selectedAccount && (
              <div className="field-hint movement-hint">
                Selecciona la cuenta cuyo saldo quieres corregir.
              </div>
            )}
            {(kind === "transfer" || kind === "sale") &&
              sourceAccount &&
              destinationAccounts.length === 0 && (
                <div className="field-hint movement-hint">
                  {kind === "transfer"
                    ? "No hay otra cuenta disponible en la misma moneda."
                    : "No hay una cuenta disponible en otra moneda para recibir la venta."}
                </div>
              )}

            <button
              className="submit-button"
              disabled={!canSubmit}
              type="submit"
            >
              {isSaving ? <span className="button-spinner" /> : <span>+</span>}
              {isSaving ? "Guardando..." : "Registrar movimiento"}
            </button>
          </form>
        </section>

        <aside className="movement-info-panel panel">
          <div className="panel-kicker">DETALLE</div>
          <h2>{movementKinds.find((item) => item.value === kind)?.label}</h2>
          <p>
            {kind === "expense" &&
              "El importe se descuenta del saldo de la cuenta y queda asociado a una categoría."}
            {kind === "income" &&
              "El importe se suma al saldo de la cuenta seleccionada."}
            {kind === "adjustment" &&
              "Corrige el saldo de una cuenta: un importe positivo lo aumenta y uno negativo lo reduce."}
            {kind === "transfer" &&
              "El importe sale de la cuenta de origen y se acredita en otra cuenta de la misma moneda."}
            {kind === "sale" &&
              "Registra el importe vendido y el importe recibido. La cuenta de destino debe tener otra moneda."}
          </p>
          {(kind === "transfer" || kind === "sale") && (
            <div className="movement-info-note">
              {kind === "transfer"
                ? "Las transferencias no convierten moneda: el importe es igual en ambas cuentas."
                : "La venta puede registrar importes diferentes según la cotización aplicada."}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function movementLocalDateKey(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const movementBusinessMonthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric",
});

function getMovementDeleteBlockReason(movement: AccountMovement) {
  if (
    movement.movementType.code !== "EXPENSE" &&
    movement.movementType.code !== "INCOME"
  ) {
    return "Este movimiento no se puede eliminar: solo se permiten gastos e ingresos.";
  }

  const movementDate = new Date(movement.date);
  if (
    !Number.isFinite(movementDate.getTime()) ||
    movementBusinessMonthFormatter.format(movementDate) !==
      movementBusinessMonthFormatter.format(new Date())
  ) {
    return "Este movimiento no se puede eliminar: solo se permiten gastos e ingresos del mes vigente.";
  }

  return null;
}

function movementDetail(movement: AccountMovement) {
  if (movement.expense) return movement.expense.name;
  if (movement.description) return movement.description;
  return movement.operationId
    ? `Operación ${movement.operationId.slice(0, 8)}`
    : "—";
}

function AccountMovementsPage() {
  const [accounts, setAccounts] = useState<MovementAccountOption[] | null>(
    null,
  );
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [movementRequest, setMovementRequest] =
    useState<MovementRequestState | null>(null);
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    type: "",
    detail: "",
    category: "",
    amountFrom: "",
    amountTo: "",
  });
  const [sort, setSort] = useState<{
    field: MovementSortField;
    direction: "asc" | "desc";
  }>({ field: "date", direction: "desc" });
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountsRetryKey, setAccountsRetryKey] = useState(0);
  const [movementsRetryKey, setMovementsRetryKey] = useState(0);
  const [deletingMovementId, setDeletingMovementId] = useState<string | null>(
    null,
  );
  const [movementDeleteError, setMovementDeleteError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    async function loadAccounts() {
      try {
        const result =
          await request<MovementAccountOption[]>("financial-account");
        if (!cancelled) {
          setAccounts(result);
          setAccountsError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setAccounts(null);
          setAccountsError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudieron cargar las cuentas financieras.",
          );
        }
      }
    }

    void loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [accountsRetryKey]);

  useEffect(() => {
    if (!selectedAccountId) return;

    let cancelled = false;
    const requestKey = `${selectedAccountId}:${movementsRetryKey}`;

    async function loadMovements() {
      try {
        const result = await request<AccountMovement[]>(
          `movement/financial-account/${selectedAccountId}`,
        );
        if (!cancelled) {
          setMovementRequest({
            requestKey,
            status: "success",
            movements: result,
          });
        }
      } catch (loadError) {
        if (!cancelled) {
          setMovementRequest({
            requestKey,
            status: "error",
            error:
              loadError instanceof Error
                ? loadError.message
                : "No se pudieron cargar los movimientos de la cuenta.",
          });
        }
      }
    }

    void loadMovements();
    return () => {
      cancelled = true;
    };
  }, [selectedAccountId, movementsRetryKey]);

  const movementRequestKey = `${selectedAccountId}:${movementsRetryKey}`;
  const currentMovementRequest =
    movementRequest?.requestKey === movementRequestKey ? movementRequest : null;
  const movements =
    currentMovementRequest?.status === "success"
      ? currentMovementRequest.movements
      : null;
  const movementsError =
    currentMovementRequest?.status === "error"
      ? currentMovementRequest.error
      : null;
  const accountOptions = accounts ?? [];
  const selectedAccount = accountOptions.find(
    (account) => account.id === selectedAccountId,
  );
  const movementTypes = useMemo(
    () =>
      [
        ...new Set(
          (movements ?? []).map(({ movementType }) => movementType.name),
        ),
      ].sort((left, right) => left.localeCompare(right, "es")),
    [movements],
  );

  const filteredMovements = useMemo(() => {
    if (!movements) return [];

    const detailQuery = filters.detail.trim().toLocaleLowerCase();
    const categoryQuery = filters.category.trim().toLocaleLowerCase();
    const amountFrom =
      filters.amountFrom === "" ? null : Number(filters.amountFrom);
    const amountTo = filters.amountTo === "" ? null : Number(filters.amountTo);

    return movements
      .filter((movement) => {
        const dateKey = movementLocalDateKey(movement.date);
        const category = movement.expense?.category.name ?? "";

        return (
          (!filters.dateFrom || dateKey >= filters.dateFrom) &&
          (!filters.dateTo || dateKey <= filters.dateTo) &&
          (!filters.type || movement.movementType.name === filters.type) &&
          (!detailQuery ||
            movementDetail(movement)
              .toLocaleLowerCase()
              .includes(detailQuery)) &&
          (!categoryQuery ||
            category.toLocaleLowerCase().includes(categoryQuery)) &&
          (amountFrom === null || movement.amount >= amountFrom) &&
          (amountTo === null || movement.amount <= amountTo)
        );
      })
      .sort((left, right) => {
        let comparison: number;
        if (sort.field === "date") {
          comparison =
            new Date(left.date).getTime() - new Date(right.date).getTime();
        } else if (sort.field === "amount") {
          comparison = left.amount - right.amount;
        } else {
          const valueForField = (movement: AccountMovement) => {
            if (sort.field === "type") return movement.movementType.name;
            if (sort.field === "detail") return movementDetail(movement);
            return movement.expense?.category.name ?? "";
          };
          comparison = valueForField(left).localeCompare(
            valueForField(right),
            "es",
            {
              sensitivity: "base",
            },
          );
        }
        return sort.direction === "asc" ? comparison : -comparison;
      });
  }, [filters, movements, sort]);

  const activeFilters = Object.values(filters).some(Boolean);
  const isLoadingAccounts = accounts === null && !accountsError;
  const isLoadingMovements =
    selectedAccountId !== "" && !currentMovementRequest;

  function updateFilter(name: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function toggleSort(field: MovementSortField) {
    setSort((current) => ({
      field,
      direction:
        current.field === field && current.direction === "asc" ? "desc" : "asc",
    }));
  }

  function clearFilters() {
    setFilters({
      dateFrom: "",
      dateTo: "",
      type: "",
      detail: "",
      category: "",
      amountFrom: "",
      amountTo: "",
    });
  }

  function retryAccounts() {
    setAccounts(null);
    setAccountsError(null);
    setAccountsRetryKey((key) => key + 1);
  }

  async function removeMovement(movement: AccountMovement) {
    const blockReason = getMovementDeleteBlockReason(movement);
    if (blockReason) return;

    const movementLabel =
      movement.movementType.code === "EXPENSE" ? "gasto" : "ingreso";
    const amount = `${originBalanceFormat.format(movement.amount)} ${selectedAccount?.currency.code ?? ""}`;
    if (
      !window.confirm(
        `¿Eliminar este ${movementLabel}?\n${movementDetail(movement)}\n${amount}\n\nEsta acción es permanente y actualizará el saldo.`,
      )
    ) {
      return;
    }

    setDeletingMovementId(movement.id);
    setMovementDeleteError(null);
    try {
      await request<AccountMovement>(
        `movement/${encodeURIComponent(movement.id)}`,
        { method: "DELETE" },
      );
      setMovementRequest((current) =>
        current?.requestKey === movementRequestKey &&
        current.status === "success"
          ? {
              ...current,
              movements: current.movements.filter(
                ({ id }) => id !== movement.id,
              ),
            }
          : current,
      );
    } catch (deleteError) {
      setMovementDeleteError(
        deleteError instanceof Error
          ? deleteError.message
          : "No se pudo eliminar el movimiento.",
      );
    } finally {
      setDeletingMovementId(null);
    }
  }

  const accountLabel = (account: MovementAccountOption) =>
    `${account.accountHolder.name} — ${account.financialAccountType.name} · ${account.currency.code}${account.isActive ? "" : " · Inactiva"}`;

  const columnHeaders: {
    field: MovementSortField;
    label: string;
  }[] = [
    { field: "date", label: "Fecha" },
    { field: "type", label: "Tipo" },
    { field: "detail", label: "Detalle" },
    { field: "category", label: "Categoría" },
    { field: "amount", label: "Importe" },
  ];

  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">CONSULTA DE MOVIMIENTOS</div>
          <h1>Movimientos por cuenta</h1>
          <p>Selecciona una cuenta para consultar y filtrar su historial.</p>
        </div>
      </section>

      <section className="account-movements-selector panel">
        <label className="form-field">
          <span>
            Cuenta financiera
            <span className="required-mark"> *</span>
          </span>
          <select
            aria-label="Seleccionar cuenta financiera"
            disabled={isLoadingAccounts || accountOptions.length === 0}
            onChange={(event) => {
              setSelectedAccountId(event.target.value);
              setMovementsRetryKey((key) => key + 1);
              setSort({ field: "date", direction: "desc" });
              clearFilters();
            }}
            value={selectedAccountId}
          >
            <option value="">
              {isLoadingAccounts
                ? "Cargando cuentas..."
                : accountOptions.length
                  ? "Selecciona una cuenta"
                  : "No hay cuentas financieras"}
            </option>
            {accountOptions.map((account) => (
              <option key={account.id} value={account.id}>
                {accountLabel(account)}
              </option>
            ))}
          </select>
        </label>
        {accountsError && (
          <div className="alert alert-error" role="alert">
            <span className="alert-icon">!</span>
            <span>{accountsError}</span>
            <button
              className="movement-retry-button"
              onClick={retryAccounts}
              type="button"
            >
              Reintentar
            </button>
          </div>
        )}
      </section>

      {!selectedAccount ? (
        <div className="movement-selection-hint">
          Selecciona una cuenta para ver sus movimientos.
        </div>
      ) : (
        <section
          className="account-movements-panel panel"
          aria-label={`Movimientos de ${accountLabel(selectedAccount)}`}
        >
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">HISTORIAL</div>
              <h2>{selectedAccount.accountHolder.name}</h2>
              <p>{accountLabel(selectedAccount)}</p>
            </div>
            <span className="record-count">
              {isLoadingMovements
                ? "Cargando..."
                : movements
                  ? `${movements.length} movimientos`
                  : "—"}
            </span>
          </div>

          {movementDeleteError && (
            <div className="alert alert-error movement-list-error" role="alert">
              <span className="alert-icon">!</span>
              <span>{movementDeleteError}</span>
            </div>
          )}

          {movementsError && (
            <div className="alert alert-error movement-list-error" role="alert">
              <span className="alert-icon">!</span>
              <span>{movementsError}</span>
              <button
                className="movement-retry-button"
                onClick={() => setMovementsRetryKey((key) => key + 1)}
                type="button"
              >
                Reintentar
              </button>
            </div>
          )}

          {movements && movements.length > 0 && (
            <div className="movement-results-toolbar">
              <span>
                Mostrando <strong>{filteredMovements.length}</strong> de{" "}
                <strong>{movements.length}</strong> movimientos
              </span>
              <button
                className="movement-clear-filters"
                disabled={!activeFilters}
                onClick={clearFilters}
                type="button"
              >
                Limpiar filtros
              </button>
            </div>
          )}

          <div className="table-scroll">
            <table className="account-movements-table">
              <thead>
                <tr>
                  {columnHeaders.map(({ field, label }) => (
                    <th
                      aria-sort={
                        sort.field === field
                          ? sort.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      key={field}
                    >
                      <button
                        className="movement-sort-button"
                        onClick={() => toggleSort(field)}
                        type="button"
                      >
                        {label}
                        <span aria-hidden="true">
                          {sort.field === field
                            ? sort.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </span>
                      </button>
                    </th>
                  ))}
                  <th className="movement-actions-heading" />
                </tr>
                {movements && movements.length > 0 && (
                  <tr className="movement-filter-row">
                    <th>
                      <div className="movement-date-filters">
                        <input
                          aria-label="Filtrar fecha desde"
                          onChange={(event) =>
                            updateFilter("dateFrom", event.target.value)
                          }
                          type="date"
                          value={filters.dateFrom}
                        />
                        <input
                          aria-label="Filtrar fecha hasta"
                          onChange={(event) =>
                            updateFilter("dateTo", event.target.value)
                          }
                          type="date"
                          value={filters.dateTo}
                        />
                      </div>
                    </th>
                    <th>
                      <select
                        aria-label="Filtrar por tipo"
                        onChange={(event) =>
                          updateFilter("type", event.target.value)
                        }
                        value={filters.type}
                      >
                        <option value="">Todos</option>
                        {movementTypes.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </th>
                    <th>
                      <input
                        aria-label="Filtrar por detalle"
                        onChange={(event) =>
                          updateFilter("detail", event.target.value)
                        }
                        placeholder="Buscar detalle"
                        type="search"
                        value={filters.detail}
                      />
                    </th>
                    <th>
                      <input
                        aria-label="Filtrar por categoría"
                        onChange={(event) =>
                          updateFilter("category", event.target.value)
                        }
                        placeholder="Buscar categoría"
                        type="search"
                        value={filters.category}
                      />
                    </th>
                    <th>
                      <div className="movement-amount-filters">
                        <input
                          aria-label="Filtrar importe desde"
                          onChange={(event) =>
                            updateFilter("amountFrom", event.target.value)
                          }
                          placeholder="Desde"
                          step="any"
                          type="number"
                          value={filters.amountFrom}
                        />
                        <input
                          aria-label="Filtrar importe hasta"
                          onChange={(event) =>
                            updateFilter("amountTo", event.target.value)
                          }
                          placeholder="Hasta"
                          step="any"
                          type="number"
                          value={filters.amountTo}
                        />
                      </div>
                    </th>
                    <th />
                  </tr>
                )}
              </thead>
              <tbody>
                {isLoadingMovements ? (
                  <tr>
                    <td className="table-state" colSpan={6}>
                      <span className="spinner" />
                      Cargando movimientos...
                    </td>
                  </tr>
                ) : movementsError ? (
                  <tr>
                    <td className="table-state" colSpan={6}>
                      No se pudieron cargar los movimientos.
                    </td>
                  </tr>
                ) : !movements?.length ? (
                  <tr>
                    <td className="table-state" colSpan={6}>
                      Esta cuenta todavía no tiene movimientos.
                    </td>
                  </tr>
                ) : filteredMovements.length === 0 ? (
                  <tr>
                    <td className="table-state" colSpan={6}>
                      No hay movimientos que coincidan con los filtros.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((movement) => (
                    <tr key={movement.id}>
                      <td>
                        {Number.isFinite(new Date(movement.date).getTime())
                          ? dashboardDateFormat.format(new Date(movement.date))
                          : "Fecha inválida"}
                      </td>
                      <td>{movement.movementType.name}</td>
                      <td
                        title={
                          movement.operationId
                            ? `Operación ${movement.operationId}`
                            : undefined
                        }
                      >
                        {movementDetail(movement)}
                      </td>
                      <td>{movement.expense?.category.name ?? "—"}</td>
                      <td
                        className={`movement-account-amount ${
                          movement.amount > 0
                            ? "positive"
                            : movement.amount < 0
                              ? "negative"
                              : ""
                        }`}
                      >
                        {originBalanceFormat.format(movement.amount)}{" "}
                        {selectedAccount.currency.code}
                      </td>
                      <td className="movement-actions-cell">
                        <span
                          className="movement-delete-tooltip"
                          title={
                            getMovementDeleteBlockReason(movement) ??
                            (deletingMovementId
                              ? deletingMovementId === movement.id
                                ? "Eliminando..."
                                : "Esperá a que termine la eliminación actual."
                              : "Eliminar movimiento")
                          }
                        >
                          <button
                            aria-label={
                              getMovementDeleteBlockReason(movement)
                                ? "Movimiento no eliminable"
                                : movement.movementType.code === "EXPENSE"
                                  ? "Eliminar gasto"
                                  : "Eliminar ingreso"
                            }
                            className="movement-delete-button"
                            disabled={
                              getMovementDeleteBlockReason(movement) !== null ||
                              deletingMovementId !== null
                            }
                            onClick={() => void removeMovement(movement)}
                            type="button"
                          >
                            {deletingMovementId === movement.id ? (
                              <span className="small-spinner" />
                            ) : (
                              <svg viewBox="0 0 18 18" aria-hidden="true">
                                <path d="M3.5 5h11M7 5V3.5h4V5m2.8 0-.6 9.5H4.8L4.2 5m3 2.5v4m3.6-4v4" />
                              </svg>
                            )}
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

function App() {
  const [activePage, setActivePage] = useState<PageKey>("dashboard");
  const [isReportsExpanded, setIsReportsExpanded] = useState(true);
  const [isAdministrationExpanded, setIsAdministrationExpanded] =
    useState(true);
  const [activeEntity, setActiveEntity] = useState<EntityKey>("account-holder");
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [formOptions, setFormOptions] = useState<Record<string, AdminRecord[]>>(
    {},
  );
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [editingRecord, setEditingRecord] = useState<AdminRecord | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<AdminRecord | null>(null);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const config = entities[activeEntity];
  const isEditableEntity =
    activeEntity === "account-holder" ||
    activeEntity === "financial-account-type" ||
    activeEntity === "financial-account" ||
    activeEntity === "currency" ||
    activeEntity === "currency-type" ||
    activeEntity === "category";
  const isMovementLocked = (record: AdminRecord) =>
    (activeEntity === "currency" || activeEntity === "currency-type") &&
    (record.movementCount ?? 0) > 0;
  const hasMissingOptions = config.fields.some(
    (field) =>
      field.optionsEndpoint && !formOptions[field.optionsEndpoint]?.length,
  );

  useEffect(() => {
    if (activePage !== "administration") return;

    let cancelled = false;

    async function loadData() {
      try {
        const optionEndpoints = [
          ...new Set(
            config.fields.flatMap((field) =>
              field.optionsEndpoint ? [field.optionsEndpoint] : [],
            ),
          ),
        ];
        const [entityRecords, optionEntries] = await Promise.all([
          request<AdminRecord[]>(config.endpoint),
          Promise.all(
            optionEndpoints.map(
              async (endpoint) =>
                [endpoint, await request<AdminRecord[]>(endpoint)] as const,
            ),
          ),
        ]);

        if (cancelled) return;
        setRecords(entityRecords);
        setFormOptions(Object.fromEntries(optionEntries));
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudieron cargar los datos.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [activeEntity, activePage, config.endpoint, config.fields, refreshKey]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return records;

    return records.filter((record) =>
      [
        record.name,
        record.code,
        record.symbol,
        record.currencyType?.name,
        record.accountHolder?.name,
        record.financialAccountType?.name,
        record.currency?.name,
        record.currency?.code,
        record.id,
      ]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(query)),
    );
  }, [records, search]);

  function selectEntity(entity: EntityKey) {
    setActivePage("administration");
    setIsAdministrationExpanded(true);
    setActiveEntity(entity);
    setFormValues({});
    setEditingRecord(null);
    setQuoteTarget(null);
    setFormOptions({});
    setSearch("");
    setError(null);
    setNotice(null);
    setIsLoading(true);
  }

  function selectDashboard() {
    setActivePage("dashboard");
    setError(null);
    setNotice(null);
  }

  function selectMonthlyBalancesReport() {
    setActivePage("reports");
    setError(null);
    setNotice(null);
  }

  function selectBlueDollarRate() {
    setActivePage("blue-dollar-rate");
    setIsAdministrationExpanded(true);
    setError(null);
    setNotice(null);
  }

  function selectDollarCurrencyQuotes() {
    setActivePage("dollar-currency-quotes");
    setIsAdministrationExpanded(true);
    setError(null);
    setNotice(null);
  }

  function selectMovements() {
    setActivePage("movements");
    setError(null);
    setNotice(null);
  }

  function selectAccountMovements() {
    setActivePage("account-movements");
    setError(null);
    setNotice(null);
  }

  function refreshData() {
    setError(null);
    setNotice(null);
    setIsLoading(true);
    setRefreshKey((key) => key + 1);
  }

  function editRecord(record: AdminRecord) {
    setQuoteTarget(null);
    setEditingRecord(record);
    setFormValues({
      name: record.name ?? "",
      accountHolderId: record.accountHolderId ?? "",
      financialAccountTypeId: record.financialAccountTypeId ?? "",
      currencyId: record.currencyId ?? "",
      currencyTypeId: record.currencyTypeId ?? "",
      code: record.code ?? "",
      symbol: record.symbol ?? "",
      isActive: record.isActive === false ? "false" : "true",
    });
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditingRecord(null);
    setQuoteTarget(null);
    setFormValues({});
    setError(null);
    setNotice(null);
  }

  function addQuoteForAsset(record: AdminRecord) {
    setEditingRecord(null);
    setQuoteTarget(record);
    setFormValues({ date: getLocalDateInputValue(), usdValue: "" });
    setError(null);
    setNotice(null);
  }

  async function addDollarCurrencyQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quoteTarget) return;

    const usdValue = Number(formValues.usdValue);
    if (!Number.isFinite(usdValue) || usdValue <= 0) {
      setError("El valor de la cotización debe ser mayor que cero.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      await request<DollarCurrencyQuote>("dollar-currency-quote", {
        method: "POST",
        body: JSON.stringify({
          currencyId: quoteTarget.id,
          date: formValues.date,
          usdValue,
        }),
      });
      setQuoteTarget(null);
      setFormValues({});
      setNotice(
        `Se agregó la cotización USD para ${quoteTarget.code ?? quoteTarget.name}.`,
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo agregar la cotización USD.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function addRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const recordBeingEdited = editingRecord;
    const accountHolderMovementCount = recordBeingEdited?.movementCount ?? 0;
    const accountHolderWithMovements =
      activeEntity === "account-holder" && accountHolderMovementCount > 0;
    if (
      accountHolderWithMovements &&
      !window.confirm(
        `Este titular tiene ${accountHolderMovementCount} movimientos. ` +
          "Si cambiás el nombre, también se actualizará cómo aparece en el historial. ¿Querés continuar?",
      )
    ) {
      return;
    }

    const isFinancialAccountEdit =
      activeEntity === "financial-account" && recordBeingEdited !== null;

    setIsSaving(true);
    setError(null);
    setNotice(null);

    const payload = Object.fromEntries(
      config.fields.map((field) => [
        field.name,
        formValues[field.name]?.trim() ?? "",
      ]),
    );
    if (isFinancialAccountEdit) {
      Object.assign(payload, {
        isActive: formValues.isActive === "true",
      });
    }

    try {
      await request<AdminRecord>(
        recordBeingEdited
          ? `${config.endpoint}/${recordBeingEdited.id}`
          : config.endpoint,
        {
          method: recordBeingEdited ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setFormValues({});
      setEditingRecord(null);
      setNotice(
        recordBeingEdited
          ? `Se actualizó ${config.singular}.`
          : `Se agregó ${config.singular}.`,
      );
      setIsLoading(true);
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : recordBeingEdited
            ? `No se pudo actualizar ${config.singular}.`
            : `No se pudo agregar ${config.singular}.`,
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteRecord(record: AdminRecord) {
    if (!window.confirm(`¿Eliminar este registro de ${config.singular}?`))
      return;

    setDeletingId(record.id);
    setError(null);
    setNotice(null);
    try {
      await request<AdminRecord>(`${config.endpoint}/${record.id}`, {
        method: "DELETE",
      });
      if (editingRecord?.id === record.id) {
        setEditingRecord(null);
        setFormValues({});
      }
      setNotice(`Se eliminó ${config.singular}.`);
      setIsLoading(true);
      setRefreshKey((key) => key + 1);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : `No se pudo eliminar ${config.singular}.`,
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="app-shell" onWheelCapture={blurNumberInputOnWheel}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <span className="brand-name">Finanzas</span>
            <span className="brand-caption">PERSONALES</span>
          </div>
        </div>

        <div className="sidebar-label nav-label">NAVEGACIÓN</div>
        <nav className="admin-nav" aria-label="Navegación principal">
          <button
            className={`nav-item${activePage === "dashboard" ? " active" : ""}`}
            onClick={selectDashboard}
            type="button"
            aria-current={activePage === "dashboard" ? "page" : undefined}
          >
            <span className="nav-item-icon" aria-hidden="true">
              IN
            </span>
            <span>Inicio</span>
            {activePage === "dashboard" && <span className="nav-active-mark" />}
          </button>
          <button
            aria-current={activePage === "movements" ? "page" : undefined}
            className={`nav-item${activePage === "movements" ? " active" : ""}`}
            onClick={selectMovements}
            type="button"
          >
            <span className="nav-item-icon" aria-hidden="true">
              MV
            </span>
            <span>Movimientos</span>
            {activePage === "movements" && <span className="nav-active-mark" />}
          </button>
          <button
            aria-current={
              activePage === "account-movements" ? "page" : undefined
            }
            className={`nav-item${activePage === "account-movements" ? " active" : ""}`}
            onClick={selectAccountMovements}
            type="button"
          >
            <span className="nav-item-icon" aria-hidden="true">
              MC
            </span>
            <span>Movimientos por cuenta</span>
            {activePage === "account-movements" && (
              <span className="nav-active-mark" />
            )}
          </button>
          <button
            aria-controls="reports-menu"
            aria-expanded={isReportsExpanded}
            className={`nav-heading${activePage === "reports" ? " nav-heading-active" : ""}`}
            onClick={() => setIsReportsExpanded((expanded) => !expanded)}
            type="button"
          >
            <span className="nav-heading-icon" aria-hidden="true">
              RP
            </span>
            <span>Reportes</span>
            <span
              className={`nav-heading-chevron${isReportsExpanded ? " expanded" : ""}`}
              aria-hidden="true"
            >
              ⌄
            </span>
          </button>
          {isReportsExpanded && (
            <div className="reports-submenu" id="reports-menu">
              <button
                aria-current={activePage === "reports" ? "page" : undefined}
                className={`nav-item${activePage === "reports" ? " active" : ""}`}
                onClick={selectMonthlyBalancesReport}
                type="button"
              >
                <span className="nav-item-icon" aria-hidden="true">
                  EV
                </span>
                <span>Evolución Mensual de Saldos</span>
                {activePage === "reports" && (
                  <span className="nav-active-mark" />
                )}
              </button>
            </div>
          )}
          <button
            aria-controls="administration-menu"
            aria-expanded={isAdministrationExpanded}
            className={`nav-heading${activePage === "administration" || activePage === "blue-dollar-rate" || activePage === "dollar-currency-quotes" ? " nav-heading-active" : ""}`}
            onClick={() => setIsAdministrationExpanded((expanded) => !expanded)}
            type="button"
          >
            <span className="nav-heading-icon" aria-hidden="true">
              ⚙
            </span>
            <span>Administración</span>
            <span
              className={`nav-heading-chevron${isAdministrationExpanded ? " expanded" : ""}`}
              aria-hidden="true"
            >
              ⌄
            </span>
          </button>
          {isAdministrationExpanded && (
            <div className="admin-submenu" id="administration-menu">
              {entityOrder.map((entity) => {
                const item = entities[entity];
                const isActive =
                  activePage === "administration" && activeEntity === entity;
                return (
                  <button
                    className={`nav-item${isActive ? " active" : ""}`}
                    key={entity}
                    onClick={() => selectEntity(entity)}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span className="nav-item-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                    {isActive && <span className="nav-active-mark" />}
                  </button>
                );
              })}
              <button
                aria-current={
                  activePage === "blue-dollar-rate" ? "page" : undefined
                }
                className={`nav-item${activePage === "blue-dollar-rate" ? " active" : ""}`}
                onClick={selectBlueDollarRate}
                type="button"
              >
                <span className="nav-item-icon" aria-hidden="true">
                  U$
                </span>
                <span>Cotización dólar blue</span>
                {activePage === "blue-dollar-rate" && (
                  <span className="nav-active-mark" />
                )}
              </button>
              <button
                aria-current={
                  activePage === "dollar-currency-quotes" ? "page" : undefined
                }
                className={`nav-item${activePage === "dollar-currency-quotes" ? " active" : ""}`}
                onClick={selectDollarCurrencyQuotes}
                type="button"
              >
                <span className="nav-item-icon" aria-hidden="true">
                  USD
                </span>
                <span>Cotización USD de activos</span>
                {activePage === "dollar-currency-quotes" && (
                  <span className="nav-active-mark" />
                )}
              </button>
            </div>
          )}
        </nav>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Finanzas</span>
            <span className="breadcrumb-separator">/</span>
            <strong>
              {activePage === "dashboard"
                ? "Inicio"
                : activePage === "reports"
                  ? "Evolución Mensual de Saldos"
                  : activePage === "movements"
                    ? "Movimientos"
                    : activePage === "account-movements"
                      ? "Movimientos por cuenta"
                      : activePage === "blue-dollar-rate"
                        ? "Cotización dólar blue"
                        : activePage === "dollar-currency-quotes"
                          ? "Cotización USD de activos"
                          : "Administración"}
            </strong>
          </div>
        </header>

        <div className="page-content">
          {activePage === "dashboard" ? (
            <Dashboard onAddBlueDollarRate={selectBlueDollarRate} />
          ) : activePage === "reports" ? (
            <MonthlyBalancesReport />
          ) : activePage === "movements" ? (
            <MovementPage />
          ) : activePage === "account-movements" ? (
            <AccountMovementsPage />
          ) : activePage === "blue-dollar-rate" ? (
            <BlueDollarRatePage />
          ) : activePage === "dollar-currency-quotes" ? (
            <DollarCurrencyQuotesPage />
          ) : (
            <>
              <section className="page-heading">
                <div>
                  <div className="eyebrow">CONFIGURACIÓN DEL SISTEMA</div>
                  <h1>Administración</h1>
                  <p>
                    Organiza los datos base que usas en tus finanzas personales.
                  </p>
                </div>
                <div className="heading-decoration" aria-hidden="true">
                  <span className="decoration-square square-one" />
                  <span className="decoration-square square-two" />
                  <span className="decoration-square square-three" />
                </div>
              </section>

              <section
                className="admin-layout"
                aria-label={`Administrar ${config.plural}`}
              >
                <div className="records-panel panel">
                  <div className="panel-heading">
                    <div>
                      <div className="panel-kicker">LISTADO</div>
                      <h2>{config.label}</h2>
                      <p>Consulta y administra tus {config.plural}.</p>
                    </div>
                    <span className="record-count">
                      {records.length}{" "}
                      {records.length === 1 ? "registro" : "registros"}
                    </span>
                  </div>

                  <div className="table-toolbar">
                    <label className="search-box">
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <circle cx="8.8" cy="8.8" r="5.8" />
                        <path d="m13.2 13.2 4 4" />
                      </svg>
                      <input
                        aria-label={`Buscar ${config.plural}`}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar..."
                        type="search"
                        value={search}
                      />
                    </label>
                    <button
                      aria-label="Actualizar lista"
                      className="icon-button refresh-button"
                      onClick={refreshData}
                      type="button"
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M16.2 8A6.5 6.5 0 0 0 4.8 5.5L3.5 7" />
                        <path d="M3.5 3.8V7h3.2M3.8 12A6.5 6.5 0 0 0 15.2 14.5l1.3-1.5" />
                        <path d="M16.5 16.2V13h-3.2" />
                      </svg>
                    </button>
                  </div>

                  {error && (
                    <div className="alert alert-error" role="alert">
                      <span className="alert-icon">!</span>
                      <span>{error}</span>
                      <button
                        aria-label="Cerrar mensaje"
                        onClick={() => setError(null)}
                        type="button"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  {notice && (
                    <div className="alert alert-success" role="status">
                      <span className="alert-icon">✓</span>
                      <span>{notice}</span>
                      <button
                        aria-label="Cerrar mensaje"
                        onClick={() => setNotice(null)}
                        type="button"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          {config.columns.map((column) => (
                            <th key={column.label}>{column.label}</th>
                          ))}
                          <th
                            className={`actions-heading${isEditableEntity ? " editable-actions" : ""}${activeEntity === "currency" ? " quote-actions" : ""}`}
                          >
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {isLoading ? (
                          <tr>
                            <td
                              className="table-state"
                              colSpan={config.columns.length + 1}
                            >
                              <span className="spinner" />
                              Cargando {config.plural}...
                            </td>
                          </tr>
                        ) : filteredRecords.length === 0 ? (
                          <tr>
                            <td
                              className="table-state empty-state"
                              colSpan={config.columns.length + 1}
                            >
                              <span className="empty-icon" aria-hidden="true">
                                ⌕
                              </span>
                              <strong>
                                {search
                                  ? "Sin resultados"
                                  : "Todavía no hay registros"}
                              </strong>
                              <span>
                                {search
                                  ? "Prueba con otro término de búsqueda."
                                  : `Agrega tu primer ${config.singular} usando el formulario.`}
                              </span>
                            </td>
                          </tr>
                        ) : (
                          filteredRecords.map((record) => (
                            <tr key={record.id}>
                              {config.columns.map((column) => (
                                <td key={column.label}>
                                  {column.render(record) ?? "—"}
                                </td>
                              ))}
                              <td
                                className={`actions-cell${isEditableEntity ? " editable-actions" : ""}${activeEntity === "currency" ? " quote-actions" : ""}`}
                              >
                                <div className="record-action-buttons">
                                  {activeEntity === "currency" && (
                                    <button
                                      aria-label={`Agregar cotización USD para ${record.code ?? record.name}`}
                                      className="quote-button"
                                      onClick={() => addQuoteForAsset(record)}
                                      title="Agregar cotización USD"
                                      type="button"
                                    >
                                      USD
                                    </button>
                                  )}
                                  {isEditableEntity && (
                                    <button
                                      aria-label={
                                        isMovementLocked(record)
                                          ? `No se puede editar ${config.singular}: tiene movimientos`
                                          : `Editar ${config.singular}`
                                      }
                                      className="edit-button"
                                      disabled={isMovementLocked(record)}
                                      onClick={() => editRecord(record)}
                                      title={
                                        isMovementLocked(record)
                                          ? "No se puede editar porque tiene movimientos"
                                          : "Editar"
                                      }
                                      type="button"
                                    >
                                      <svg
                                        viewBox="0 0 18 18"
                                        aria-hidden="true"
                                      >
                                        <path d="m11.8 3.2 3 3M3.5 14.5l.7-3.1 7.9-7.9a1.4 1.4 0 0 1 2 2l-7.9 7.9-2.7 1.1Z" />
                                      </svg>
                                    </button>
                                  )}
                                  <button
                                    aria-label={`Eliminar ${config.singular}`}
                                    className="delete-button"
                                    disabled={deletingId === record.id}
                                    onClick={() => void deleteRecord(record)}
                                    title="Eliminar"
                                    type="button"
                                  >
                                    {deletingId === record.id ? (
                                      <span className="small-spinner" />
                                    ) : (
                                      <svg
                                        viewBox="0 0 18 18"
                                        aria-hidden="true"
                                      >
                                        <path d="M3.5 5h11M7 5V3.5h4V5m2.8 0-.6 9.5H4.8L4.2 5m3 2.5v4m3.6-4v4" />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="table-footer">
                    <span>
                      Mostrando <strong>{filteredRecords.length}</strong> de{" "}
                      <strong>{records.length}</strong> registros
                    </span>
                  </div>
                </div>

                <aside className="form-panel panel">
                  <div className="form-heading">
                    <div className="form-heading-icon" aria-hidden="true">
                      {config.icon}
                    </div>
                    <div>
                      <div className="panel-kicker">
                        {quoteTarget
                          ? "COTIZACIÓN USD"
                          : editingRecord
                            ? "EDICIÓN"
                            : "NUEVO REGISTRO"}
                      </div>
                      <h2>
                        {quoteTarget
                          ? `Cotización de ${quoteTarget.code ?? quoteTarget.name}`
                          : editingRecord
                            ? `Editar ${config.singular}`
                            : `Agregar ${config.singular}`}
                      </h2>
                    </div>
                  </div>
                  <p className="form-intro">
                    {quoteTarget
                      ? "Ingresa el valor en USD de una unidad del activo para la fecha seleccionada."
                      : editingRecord
                        ? "Actualiza los datos y guarda los cambios."
                        : "Completa los datos para agregarlo a tu configuración."}
                  </p>

                  <form
                    className="admin-form"
                    onSubmit={(event) => {
                      if (quoteTarget) {
                        void addDollarCurrencyQuote(event);
                      } else {
                        void addRecord(event);
                      }
                    }}
                  >
                    {quoteTarget ? (
                      <>
                        <label className="form-field">
                          <span>
                            Fecha
                            <span className="required-mark"> *</span>
                          </span>
                          <input
                            onChange={(event) =>
                              setFormValues((values) => ({
                                ...values,
                                date: event.target.value,
                              }))
                            }
                            required
                            type="date"
                            value={formValues.date ?? ""}
                          />
                        </label>
                        <label className="form-field">
                          <span>
                            Valor por unidad (USD)
                            <span className="required-mark"> *</span>
                          </span>
                          <input
                            min="0"
                            onChange={(event) =>
                              setFormValues((values) => ({
                                ...values,
                                usdValue: event.target.value,
                              }))
                            }
                            placeholder="Ej. 1.25"
                            required
                            step="any"
                            type="number"
                            value={formValues.usdValue ?? ""}
                          />
                        </label>
                      </>
                    ) : (
                      config.fields.map((field) => (
                        <label className="form-field" key={field.name}>
                          <span>
                            {field.label}
                            <span className="required-mark"> *</span>
                          </span>
                          {field.type === "select" ? (
                            <select
                              disabled={
                                isLoading ||
                                (editingRecord !== null &&
                                  activeEntity === "financial-account" &&
                                  field.name === "currencyId" &&
                                  (editingRecord._count?.movements ?? 0) > 0) ||
                                (field.optionsEndpoint
                                  ? !formOptions[field.optionsEndpoint]?.length
                                  : false)
                              }
                              onChange={(event) =>
                                setFormValues((values) => ({
                                  ...values,
                                  [field.name]: event.target.value,
                                }))
                              }
                              required
                              value={formValues[field.name] ?? ""}
                            >
                              <option disabled value="">
                                {field.placeholder}
                              </option>
                              {(field.optionsEndpoint
                                ? (formOptions[field.optionsEndpoint] ?? [])
                                : []
                              ).map((option) => (
                                <option key={option.id} value={option.id}>
                                  {field.optionLabel?.(option) ??
                                    option.name ??
                                    option.id}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              autoComplete="off"
                              onChange={(event) =>
                                setFormValues((values) => ({
                                  ...values,
                                  [field.name]: event.target.value,
                                }))
                              }
                              placeholder={field.placeholder}
                              required
                              type="text"
                              value={formValues[field.name] ?? ""}
                            />
                          )}
                        </label>
                      ))
                    )}

                    {!quoteTarget &&
                      editingRecord &&
                      activeEntity === "financial-account" &&
                      (editingRecord._count?.movements ?? 0) > 0 && (
                        <div className="field-hint">
                          La moneda no se puede cambiar porque esta cuenta tiene{" "}
                          {editingRecord._count?.movements} movimientos. Podés
                          editar el titular, el tipo de cuenta y el estado.
                        </div>
                      )}

                    {!quoteTarget &&
                      editingRecord &&
                      activeEntity === "account-holder" &&
                      (editingRecord.movementCount ?? 0) > 0 && (
                        <div className="field-hint">
                          Este titular tiene {editingRecord.movementCount}{" "}
                          movimientos. Al guardar, el nombre también se
                          actualizará en el historial y se te pedirá
                          confirmación.
                        </div>
                      )}

                    {!quoteTarget &&
                      editingRecord &&
                      activeEntity === "financial-account" && (
                        <label className="form-field">
                          <span>
                            Estado
                            <span className="required-mark"> *</span>
                          </span>
                          <select
                            onChange={(event) =>
                              setFormValues((values) => ({
                                ...values,
                                isActive: event.target.value,
                              }))
                            }
                            required
                            value={formValues.isActive ?? "true"}
                          >
                            <option value="true">Activa</option>
                            <option value="false">Inactiva</option>
                          </select>
                        </label>
                      )}

                    {!quoteTarget &&
                      hasMissingOptions &&
                      !isLoading &&
                      !error &&
                      config.emptyOptionsHint && (
                        <div className="field-hint">
                          {config.emptyOptionsHint}
                        </div>
                      )}

                    {(editingRecord || quoteTarget) && (
                      <button
                        className="cancel-edit-button"
                        onClick={cancelEdit}
                        type="button"
                      >
                        {quoteTarget
                          ? "Cancelar cotización"
                          : "Cancelar edición"}
                      </button>
                    )}

                    <button
                      className="submit-button"
                      disabled={isSaving || (!quoteTarget && hasMissingOptions)}
                      type="submit"
                    >
                      {isSaving ? (
                        <span className="button-spinner" />
                      ) : (
                        <span>+</span>
                      )}
                      {isSaving
                        ? "Guardando..."
                        : quoteTarget
                          ? "Agregar cotización"
                          : editingRecord
                            ? "Guardar cambios"
                            : `Agregar ${config.singular}`}
                    </button>
                  </form>

                  <div className="form-note">
                    <span className="note-icon" aria-hidden="true">
                      i
                    </span>
                    <span>
                      Los campos marcados con <b>*</b> son obligatorios.
                    </span>
                  </div>
                </aside>
              </section>

              <footer className="page-footer">
                <span>
                  Finanzas Personales <span className="footer-dot">·</span>{" "}
                  Administración
                </span>
                <span>Gestión de datos base</span>
              </footer>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
