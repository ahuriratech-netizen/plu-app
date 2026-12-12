import { useState } from "react";
import { api } from "../lib/api";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

export default function AdminPointsAward() {
  const [pc, setPc] = useState("");
  const [points, setPoints] = useState(10);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");

  const submit = async (e: any) => {
    e.preventDefault();
    try {
      await api.post("/admin/points/award", { pcNumber: pc.trim().toUpperCase(), points, reason });
      setMsg("Awarded!");
    } catch (err: any) {
      setMsg(err?.response?.data?.error || "Failed");
    }
  };

  return (
    <>
      <PageHeader title="Award Points" description="Grant recognition points to a member." />
      <Card className="max-w-md">
        <CardBody>
          <form onSubmit={submit} className="space-y-3">
            <Input label="Member PC No" placeholder="PC-100001" value={pc} onChange={e => setPc(e.target.value)} required />
            <Input label="Points" type="number" value={points} onChange={e => setPoints(+e.target.value)} required />
            <Input label="Reason" placeholder="e.g. Recruitment drive" value={reason} onChange={e => setReason(e.target.value)} required />
            <Button type="submit" className="w-full">Award</Button>
            {msg && <p className="text-sm text-muted">{msg}</p>}
          </form>
        </CardBody>
      </Card>
    </>
  );
}
