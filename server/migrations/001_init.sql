CREATE TABLE batteries (
  id           text PRIMARY KEY,
  site         text NOT NULL,
  model        text NOT NULL,
  capacity_kwh double precision NOT NULL CHECK (capacity_kwh > 0),
  installed_on date NOT NULL
);

CREATE TABLE readings (
  battery_id    text NOT NULL REFERENCES batteries (id) ON DELETE CASCADE,
  recorded_at   timestamptz NOT NULL,
  temperature_c double precision NOT NULL,
  voltage_v     double precision NOT NULL,
  soc_pct       double precision NOT NULL CHECK (soc_pct BETWEEN 0 AND 100),
  soh_pct       double precision NOT NULL CHECK (soh_pct BETWEEN 0 AND 100),
  -- Serves both hot queries: "latest reading" and "one battery over a time range".
  PRIMARY KEY (battery_id, recorded_at)
);

-- The retention job deletes by time across all batteries.
CREATE INDEX readings_recorded_at_idx ON readings (recorded_at);

CREATE TABLE alerts (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  battery_id      text NOT NULL REFERENCES batteries (id) ON DELETE CASCADE,
  metric          text NOT NULL CHECK (metric IN ('temperature', 'voltage', 'soc', 'soh')),
  severity        text NOT NULL CHECK (severity IN ('warning', 'critical')),
  value           double precision NOT NULL,
  threshold       double precision NOT NULL,
  opened_at       timestamptz NOT NULL,
  acknowledged_at timestamptz,
  resolved_at     timestamptz
);

-- One unresolved alert per battery and metric, enforced by the database.
CREATE UNIQUE INDEX alerts_one_unresolved_idx ON alerts (battery_id, metric)
  WHERE resolved_at IS NULL;

CREATE INDEX alerts_opened_at_idx ON alerts (opened_at DESC);
