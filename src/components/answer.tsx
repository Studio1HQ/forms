import { isDrawn } from "@/lib/file-kind";
import { displayAnswer, type StoredAnswer } from "@/lib/form";
import { PICTURE_GONE, pictureOf } from "@/lib/responses";
import { Linked } from "./linked";
import { PicturePopup } from "./picture-popup";

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** One answer as the people of a form read it. A picture opens over the page, until it is deleted, and "large" shows it right away. A file that browsers don't draw is a link that saves it. */
export function Answer({ formId, answer, sentAt, large = false }: { formId: string; answer?: StoredAnswer; sentAt: Date; large?: boolean }) {
  const picture = pictureOf(answer, sentAt);
  if (!picture) return <Linked text={displayAnswer(answer?.value)} />;
  if (picture.gone) return <span className="text-dim">{PICTURE_GONE}</span>;
  const href = `/api/forms/${formId}/uploads/${picture.id}`;
  const drawn = !picture.file || isDrawn(picture.file);
  const popup = { src: href, title: picture.file ?? (answer?.label || "Picture"), saveAs: picture.file ?? "picture.jpg" };
  const save = picture.file && (
    <a href={href} download className="text-link wrap-anywhere">
      {picture.file}
    </a>
  );
  if (!large) {
    return drawn ? (
      <PicturePopup {...popup} className="text-link max-w-full cursor-pointer truncate text-left align-bottom">
        {picture.file ?? "View picture"}
      </PicturePopup>
    ) : (
      save
    );
  }
  return (
    <>
      {drawn && (
        <PicturePopup {...popup} label={`See ${popup.title} larger`} className="mb-2 block w-fit max-w-full cursor-zoom-in">
          {/* eslint-disable-next-line @next/next/no-img-element -- as it was sent, and only for people who are logged in */}
          <img src={href} alt="" loading="lazy" className="max-h-80 max-w-full rounded border border-hair" />
        </PicturePopup>
      )}
      {save}
      <span className="mt-2 block text-sm text-dim">
        {picture.file ? `The original file. ${drawn ? "Press the picture to see it larger, or its name" : "Press its name"} to download it.` : `Kept until ${day.format(picture.ends)}. Press it to see it larger or download it.`}
      </span>
    </>
  );
}
