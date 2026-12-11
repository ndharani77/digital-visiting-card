"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import VisitingCardFace from "@/components/VisitingCardFace";
import CardActions from "@/components/CardActions";
import { getCardQrPath } from "@/lib/card-slug";
import type { UserRole, VisitingCard } from "@/lib/types";

export default function CardPreviewTile({
  card,
  onSelect,
  role,
}: {
  card: VisitingCard;
  onSelect: (card: VisitingCard) => void;
  role: UserRole;
}) {
  const viewCount = card.viewCount ?? 0;
  const [qrDialogOpen, setQrDialogOpen] = useState(false);

  return (
    <article className="min-w-0">
      <div className="group relative z-0 mx-auto w-full hover:z-10 focus-within:z-10">
        <div className="relative rounded-[18px] transition duration-200 group-hover:-translate-y-1 group-hover:shadow-xl focus-within:ring-4 focus-within:ring-blue-500/30">
          <VisitingCardFace {...card} />
          <button
            type="button"
            onClick={() => onSelect(card)}
            aria-label={`Open full preview for ${card.fullName}`}
            title="Open full preview"
            className="absolute inset-0 z-20 cursor-zoom-in rounded-[18px] focus-visible:outline-none"
          >
            <span className="sr-only">Open full preview</span>
          </button>
          <div className="pointer-events-none absolute inset-0 z-30">
            {!qrDialogOpen && (
              <span
                title={`${viewCount} total views`}
                aria-label={`${viewCount} total views`}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm"
              >
                <Eye size={14} aria-hidden="true" />
                {viewCount.toLocaleString("en-US")}
              </span>
            )}
            <div className="pointer-events-auto absolute bottom-3 right-3">
              <CardActions
                cardId={card.id}
                cardName={card.fullName}
                isActive={card.isActive}
                qrPath={getCardQrPath(card)}
                role={role}
                onQrDialogOpenChange={setQrDialogOpen}
              />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
