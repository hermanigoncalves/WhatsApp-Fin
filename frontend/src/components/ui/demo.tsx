"use client";

import * as React from "react";
import { Code2, Layers, PenTool, Sparkles } from "lucide-react";
import { CinematicHero } from "@/components/ui/cinematic-landing-hero";

const DESIGNS_HERE_URL = "https://designs.here/?via=y3n4bdt4cbfq";
const DESIGNS_HERE_OG = "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=80";
const DESIGNS_HERE_PREVIEW = "https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=80";

export default function CinematicHeroDemo() {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  return (
    <div ref={scrollRef} className="w-full h-screen overflow-y-auto overflow-x-hidden">
      <CinematicHero
        scrollContainerRef={scrollRef}
        brandName="designs.here"
        tagline1="Good designs."
        tagline2="Yours to use."
        cardCoverImage={DESIGNS_HERE_OG}
        cardCoverAlt="designs.here · Good designs. Yours to use."
        cardCoverHref={DESIGNS_HERE_URL}
        cardAspectRatio={1200 / 630}
        dockCardAtEnd={true}
        cardHeading="Crafted interfaces."
        cardDescription={
          <>
            Beautifully crafted interfaces in{" "}
            <span className="text-white font-semibold">React, HTML &amp; Figma</span>{" "}
            — ready for your next project at{" "}
            <a
              href={DESIGNS_HERE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-semibold underline decoration-blue-400/60 underline-offset-4 hover:text-blue-300 transition-colors"
            >
              designs.here
            </a>
            .
          </>
        }
        phoneEyebrow="Featured"
        phoneTitle="designs.here"
        phoneAvatar="DH"
        phonePreviewImage={DESIGNS_HERE_PREVIEW}
        phonePreviewAlt="designs.here interface showcase"
        phonePreviewTag="PRO & FREE"
        metricValue={100}
        metricLabel="Ready to Use"
        metricSublabel="React · HTML · Figma"
        phoneFeatures={[
          {
            icon: <Code2 className="w-4 h-4 text-blue-300" aria-hidden="true" />,
            title: "React & HTML",
            subtitle: "Tailwind CSS · Copy & paste",
            tag: "TSX",
            accent: "blue",
          },
          {
            icon: <Sparkles className="w-4 h-4 text-emerald-300" aria-hidden="true" />,
            title: "Figma Design Kits",
            subtitle: "Auto-layout · Design tokens",
            tag: "FIG",
            accent: "emerald",
          },
        ]}
        badges={[
          {
            icon: <Layers className="w-4 h-4 lg:w-5 lg:h-5 text-blue-300 drop-shadow-[0_0_8px_rgba(96,165,250,0.65)]" aria-hidden="true" />,
            title: "React & HTML",
            subtitle: "Copy-paste ready",
          },
          {
            icon: <PenTool className="w-4 h-4 lg:w-5 lg:h-5 text-indigo-300 drop-shadow-[0_0_8px_rgba(129,140,248,0.65)]" aria-hidden="true" />,
            title: "Figma Included",
            subtitle: "Free & Pro kits",
          },
        ]}
        ctaHeading="Good designs. Yours to use."
        ctaDescription="Beautifully crafted interfaces. Ready for your next project. Available in React, HTML and Figma."
        showDitherWave={true}
        ctaButtonsVariant="dither"
        primaryCta={{
          sublabel: "Explore at",
          label: "Explore designs.here",
          href: DESIGNS_HERE_URL,
          target: "_blank",
          ariaLabel: "Explore designs.here",
        }}
        secondaryCta={{
          sublabel: "Available in",
          label: "React, HTML & Figma",
          href: DESIGNS_HERE_URL,
          target: "_blank",
          ariaLabel: "Browse React, HTML and Figma designs on designs.here",
        }}
      />
    </div>
  );
}
