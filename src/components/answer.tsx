import { isDrawn } from "@/lib/file-kind";
import { displayAnswer, type StoredAnswer } from "@/lib/form";
import { PICTURE_GONE, pictureOf } from "@/lib/responses";
import { Linked } from "./linked";

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** One answer as the people of a form read it. A picture is a link, and in "large" the picture itself, until it is deleted. A file is a link that saves it. */
export function Answer({ formId, answer, sentAt, large = false }: { formId: string; answer?: StoredAnswer; sentAt: Date; large?: boolean }) {
  const picture = pictureOf(answer, sentAt);
  if (!picture) return <Linked text={displayAnswer(answer?.value)} />;
  if (picture.gone) return <span className="text-dim">{PICTURE_GONE}</span>;
  const href = `/api/forms/${formId}/uploads/${picture.id}`;
  if (picture.file) {
    return (
      <>
        {large && isDrawn(picture.file) && (
          // eslint-disable-next-line @next/next/no-img-element -- as it was sent, and only for people who are logged in
          <img src={href} alt="" loading="lazy" className="mb-2 block max-h-80 max-w-full rounded border border-hair" />
        )}
        <a href={href} download className="text-link wrap-anywhere">
          {picture.file}
        </a>
        {large && <span className="mt-2 block text-sm text-dim">The original file. Press its name to download it.</span>}
      </>
    );
  }
  if (!large) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
        View picture
      </a>
    );
  }
  return (
    <>
      <a href={href} target="_blank" rel="noopener noreferrer" className="block w-fit">
        {/* eslint-disable-next-line @next/next/no-img-element -- resized before it was uploaded, and only for people who are logged in */}
        <img src={href} alt={`Picture for ${answer?.label}`} loading="lazy" className="max-h-80 max-w-full rounded border border-hair" />
      </a>
      <span className="mt-2 block text-sm text-dim">Kept until {day.format(picture.ends)}. Open it to download it.</span>
    </>
  );
}
