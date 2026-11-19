import { Upload } from "lucide-react";
import { Verification } from "@/components/listing/verification";

export default function Page() {
  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Verification</h1>
        {/* Ticket 05 wires this to the upload form. */}
        <button
          type="button"
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          <Upload className="size-4" aria-hidden />
          Upload document
        </button>
      </div>

      <Verification />
    </>
  );
}
