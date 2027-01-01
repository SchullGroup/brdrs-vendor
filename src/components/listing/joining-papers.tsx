import { FileLink } from "@/components/file-link";
import { Group } from "@/components/parts";
import { Status, Table, type Tone } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import type { JoiningPaper } from "@/lib/api/verification";
import { formatDate } from "@/lib/format";

const standing: Record<JoiningPaper["status"], { name: string; tone: Tone }> = {
  SENT: { name: "Being checked", tone: "info" },
  ACCEPTED: { name: "Accepted", tone: "good" },
  REFUSED: { name: "Turned down", tone: "bad" },
};

export const JoiningPapers = ({ papers }: { papers: JoiningPaper[] }) => (
  <Group title="What you sent when you joined" note={<>Only the owner sees these. To change one, <KitLink to="/settings/support" className="k-link">write to support</KitLink>.</>}>
    <div className="k-card flush">
      <Table
        label="What you sent when you joined"
        rows={papers}
        keyOf={(p) => p.id}
        columns={[
          { head: "Document", cell: (p) => <><b>{p.label}</b><small className="break-words"><FileLink file={{ name: p.fileName, url: p.fileUrl, isPrivate: true, expiresIn: null }} />, sent {formatDate(p.sentAt)}</small>{p.expiresOn && <small>Runs out {formatDate(p.expiresOn)}</small>}</> },
          { head: "Status", cell: (p) => <div><Status tone={standing[p.status].tone}>{standing[p.status].name}</Status>{p.status === "REFUSED" && p.note && <small>{p.note}</small>}</div> },
        ]}
      />
    </div>
  </Group>
);
