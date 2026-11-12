import type { DepartmentDto } from "@payroll/types";
import { Alert, Button, Card, ConfirmDialog, Field, Modal, Spinner } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api/client";
import { keys, useDepartments } from "../api/queries";
import { PageHeader } from "../components/PageHeader";

export function DepartmentsPage() {
  const { data, isLoading, error } = useDepartments();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<DepartmentDto | "new" | null>(null);
  const [deleting, setDeleting] = useState<DepartmentDto | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/departments/${id}`),
    onSuccess: () => {
      setMessage({ tone: "success", text: `${deleting?.name} was deleted.` });
      queryClient.invalidateQueries({ queryKey: keys.departments });
    },
    onError: (err) => setMessage({ tone: "danger", text: errorMessage(err) }),
    onSettled: () => setDeleting(null),
  });

  if (isLoading) return <Spinner />;
  if (error) return <Alert tone="danger">{errorMessage(error)}</Alert>;

  return (
    <>
      <PageHeader title="Departments" actions={<Button onClick={() => setEditing("new")}>New department</Button>} />
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <Card>
        <table className="pr-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Code</th>
              <th>Manager</th>
              <th className="num">Active employees</th>
              <th className="num">Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.map((d) => (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td>{d.code}</td>
                <td>{d.managerName ?? "-"}</td>
                <td className="num">{d.activeEmployees}</td>
                <td className="num">{d.totalEmployees}</td>
                <td>
                  <div className="row-actions">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(d)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setDeleting(d)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {editing ? (
        <DepartmentModal
          department={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setMessage({ tone: "success", text: `${name} was saved.` });
            setEditing(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={!!deleting}
        danger
        title="Delete department"
        confirmLabel="Delete"
        busy={remove.isPending}
        message={`Delete the ${deleting?.name} department? This cannot be undone.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

function DepartmentModal({ department, onClose, onSaved }: { department: DepartmentDto | null; onClose: () => void; onSaved: (name: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(department?.name ?? "");
  const [code, setCode] = useState(department?.code ?? "");
  const [managerName, setManagerName] = useState(department?.managerName ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const body = { name, code, managerName: managerName || null };
      return department ? api.put(`/departments/${department.id}`, body) : api.post("/departments", body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.departments });
      onSaved(name);
    },
    onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (name.trim().length < 2) v.name = "Name must have at least 2 characters";
    if (!/^[A-Za-z]{2,6}$/.test(code.trim())) v.code = "Code must be 2-6 letters";
    setErrors(v);
    if (!Object.keys(v).length) save.mutate();
  };

  return (
    <Modal
      open
      title={department ? "Edit department" : "New department"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="dept-form" loading={save.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form id="dept-form" onSubmit={onSubmit} noValidate>
        <Field label="Name" error={errors.name} required>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Code" error={errors.code} required hint="2-6 letters, e.g. ENG">
          <input name="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Field label="Manager" error={errors.managerName}>
          <input name="managerName" value={managerName} onChange={(e) => setManagerName(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
