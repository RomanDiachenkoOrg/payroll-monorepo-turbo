import type { TaxSettingsDto } from "@payroll/types";
import { Alert, Button, Card, dateTime, Field, Pagination, percent, Spinner } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "../api/client";
import { keys, useAudit, useAuditFacets, useTaxSettings, useUsers } from "../api/queries";
import { PageHeader } from "../components/PageHeader";
import { useDebounce } from "../hooks/useDebounce";

type Tab = "tax" | "users" | "audit";

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>("tax");
  return (
    <>
      <PageHeader title="Settings" />
      <div className="tabs" role="tablist">
        {(
          [
            ["tax", "Tax & rates"],
            ["users", "Users"],
            ["audit", "Audit log"],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "tax" ? <TaxSettings /> : tab === "users" ? <Users /> : <AuditLog />}
    </>
  );
}

interface BracketRow {
  from: string;
  to: string;
  rate: string;
}

function TaxSettings() {
  const { data, isLoading } = useTaxSettings();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<BracketRow[]>([]);
  const [social, setSocial] = useState("");
  const [pension, setPension] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!data) return;
    setRows(data.brackets.map((b) => ({ from: String(b.from), to: b.to === null ? "" : String(b.to), rate: String(b.rate * 100) })));
    setSocial(String(data.socialRate * 100));
    setPension(String(data.pensionRate * 100));
  }, [data]);

  const save = useMutation({
    mutationFn: () =>
      api.put<TaxSettingsDto>("/settings/tax", {
        brackets: rows.map((r) => ({ from: Number(r.from), to: r.to === "" ? null : Number(r.to), rate: Number(r.rate) / 100 })),
        socialRate: Number(social) / 100,
        pensionRate: Number(pension) / 100,
      }),
    onSuccess: (d) => {
      queryClient.setQueryData(keys.tax, d);
      setSaved(true);
    },
  });

  if (isLoading || !data) return <Spinner />;

  const update = (i: number, key: keyof BracketRow, value: string) => {
    setSaved(false);
    setRows((r) => r.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
  };

  return (
    <Card title="Income tax brackets (monthly gross)">
      {saved ? <Alert tone="success">Tax settings saved. They apply to the next calculation.</Alert> : null}
      {save.error ? (
        <Alert tone="danger">{save.error instanceof ApiError ? (save.error.fieldErrors.brackets ?? save.error.message) : errorMessage(save.error)}</Alert>
      ) : null}
      <table className="pr-table">
        <thead>
          <tr>
            <th>From (USD)</th>
            <th>To (USD)</th>
            <th>Rate (%)</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                <input aria-label={`Bracket ${i + 1} from`} type="number" value={r.from} onChange={(e) => update(i, "from", e.target.value)} />
              </td>
              <td>
                <input aria-label={`Bracket ${i + 1} to`} type="number" placeholder="no limit" value={r.to} onChange={(e) => update(i, "to", e.target.value)} />
              </td>
              <td>
                <input aria-label={`Bracket ${i + 1} rate`} type="number" value={r.rate} onChange={(e) => update(i, "rate", e.target.value)} />
              </td>
              <td>
                <Button size="sm" variant="ghost" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  Remove
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <Button size="sm" variant="secondary" onClick={() => setRows((r) => [...r, { from: r[r.length - 1]?.to ?? "0", to: "", rate: "0" }])}>
          Add bracket
        </Button>
      </p>
      <div className="pr-form-grid" style={{ maxWidth: 480 }}>
        <Field label="Social contribution (%)">
          <input id="social-rate" type="number" value={social} onChange={(e) => setSocial(e.target.value)} />
        </Field>
        <Field label="Pension (%)">
          <input id="pension-rate" type="number" value={pension} onChange={(e) => setPension(e.target.value)} />
        </Field>
      </div>
      <p className="muted">
        Current: social {percent(data.socialRate)}, pension {percent(data.pensionRate)}.
      </p>
      <Button loading={save.isPending} onClick={() => save.mutate()}>
        Save settings
      </Button>
    </Card>
  );
}

function Users() {
  const { data, isLoading, error } = useUsers();
  if (isLoading) return <Spinner />;
  if (error) return <Alert tone="danger">{errorMessage(error)}</Alert>;
  return (
    <Card title="Users">
      <table className="pr-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Department</th>
            <th>Last login</th>
            <th>Active</th>
          </tr>
        </thead>
        <tbody>
          {data?.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{u.department ?? "-"}</td>
              <td>{dateTime(u.lastLoginAt)}</td>
              <td>{u.active ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function AuditLog() {
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounce(search);
  const { data, isLoading } = useAudit({ page, entity, action, q });
  const { data: facets } = useAuditFacets();

  return (
    <Card title="Audit log">
      <div className="pr-toolbar">
        <Field label="Entity">
          <select id="audit-entity" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}>
            <option value="">All</option>
            {facets?.entities.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Action">
          <select id="audit-action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            <option value="">All</option>
            {facets?.actions.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Search">
          <input id="audit-search" type="search" placeholder="User or details" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </Field>
      </div>
      {isLoading ? <Spinner /> : null}
      <table className="pr-table">
        <thead>
          <tr>
            <th>When</th>
            <th>User</th>
            <th>Action</th>
            <th>Entity</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {data?.items.map((a) => (
            <tr key={a.id}>
              <td>{dateTime(a.createdAt)}</td>
              <td>{a.userEmail}</td>
              <td>{a.action}</td>
              <td>
                {a.entity}
                {a.entityId ? ` #${a.entityId}` : ""}
              </td>
              <td className="muted">{a.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data ? <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} /> : null}
    </Card>
  );
}
