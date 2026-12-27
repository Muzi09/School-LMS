import { PageHeader } from "@/components/common/PageHeader"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import api from "@/api/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const levels = ["View only", "Print and export", "Full management, including publication"]
const accessKey = ["staff-access"]

function AccessEditor({ person }) {
  const cache = useQueryClient()
  const [level, setLevel] = useState(person.timetable_level)
  const [manageStaff, setManageStaff] = useState(person.manage_staff)
  const save = useMutation({
    mutationFn: () => api.put("/staff/access/" + person.id, {
      timetable_level: level, manage_staff: manageStaff, access_version: person.access_version,
    }),
    onSuccess: updated => cache.setQueryData(accessKey, /** @param {Array<{id: string}>} rows */ rows => rows.map(row => row.id === updated.id ? updated : row)),
  })
  const changed = level !== person.timetable_level || manageStaff !== person.manage_staff
  return <section aria-label="Edit access" className="space-y-5 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">{person.name}</h2>
    {person.status === "PENDING_ACTIVATION" && <p><strong>Pending Activation</strong> · Saved permissions apply at first sign-in.</p>}
    <p className="text-muted-foreground">All active staff can view the timetable. Extra timetable tools apply to every wing on the web.</p>
    <fieldset disabled={save.isPending} className="space-y-2">
      <legend className="mb-2 font-medium">Timetable access</legend>
      {levels.map((label, i) => <label key={label} className="flex items-center gap-2">
        <input type="radio" name="timetable-level" checked={level === i} onChange={() => setLevel(i)} />{label}
      </label>)}
    </fieldset>
    <label className="flex items-center gap-2"><input type="checkbox" checked={manageStaff} disabled={save.isPending}
      onChange={e => setManageStaff(e.target.checked)} />Manage staff accounts</label>
    {save.isError && <p role="alert">{save.error.message} <Button variant="outline" onPress={() => cache.invalidateQueries({ queryKey: accessKey })}>Reload</Button></p>}
    <Button isDisabled={!changed || save.isPending} onPress={() => save.mutate()}>{save.isPending ? "Saving…" : "Save access"}</Button>
  </section>
}

export default function StaffAccess() {
  const [search, setSearch] = useState("")
  const [id, setId] = useState(null)
  const query = useQuery({ queryKey: accessKey, queryFn: () => api.get("/staff/access") })
  const people = query.data ?? []
  const selected = people.find(p => p.id === id)
  const matches = people.filter(p => (p.name + " " + p.staff_id).toLowerCase().includes(search.trim().toLowerCase()))
  return <div className="space-y-5">
    <PageHeader title="Staff Access" />
    <Input aria-label="Find staff" placeholder="Search by name or staff ID" value={search} onChange={e => setSearch(e.target.value)} />
    {query.isPending && <p role="status">Loading staff…</p>}
    {query.isError && <p role="alert">{query.error.message} <Button onPress={() => query.refetch()}>Retry</Button></p>}
    <div className="grid items-start gap-5 md:grid-cols-2">
      <div className="space-y-2">
        {matches.map(p => <Button key={p.id} variant={id === p.id ? "secondary" : "outline"} className="w-full justify-start"
          onPress={() => setId(p.id)}>{p.name} · {p.staff_id}
          {p.status === "PENDING_ACTIVATION" && <span className="text-xs">Pending Activation</span>}</Button>)}
        {query.isSuccess && !matches.length && <p>No matching staff.</p>}
      </div>
      {selected && <AccessEditor key={selected.id + "-" + selected.access_version} person={selected} />}
    </div>
  </div>
}
