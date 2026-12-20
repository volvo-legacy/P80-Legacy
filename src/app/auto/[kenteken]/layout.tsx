import type { Metadata } from 'next';
import { getServerCarPreview } from '@/lib/serverCarMetadata';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kenteken: string }>;
}): Promise<Metadata> {
  const { kenteken } = await params;
  const clean = cleanKenteken(kenteken);
  const formatted = formatKenteken(clean);
  const info = await getServerCarPreview(clean);

  if (!info) {
    return {
      title: `${formatted} — P80 Legacy`,
      description: `Bekijk de historie, eigenaren en RDW-gegevens van kenteken ${formatted} op P80 Legacy.`,
    };
  }

  const carTitle = `Volvo ${info.model}${info.uitvoering ? ` ${info.uitvoering}` : ''} (${info.kenteken})`;
  const metaDetails = [
    info.bouwjaar ? String(info.bouwjaar) : null,
    info.kleur || null,
  ]
    .filter(Boolean)
    .join(' · ');

  const description = metaDetails
    ? `${metaDetails} — Bekijk foto's, tijdlijn, eigenaren en RDW-historie van deze Volvo ${info.model} op P80 Legacy.`
    : `Bekijk foto's, tijdlijn, eigenaren en RDW-historie van ${carTitle} op P80 Legacy.`;

  const imageUrl =
    info.heroPhotoUrl || `https://p80legacy.nl/api/og/car?kenteken=${encodeURIComponent(clean)}`;

  return {
    title: `${carTitle} · P80 Legacy`,
    description,
    openGraph: {
      title: carTitle,
      description,
      url: `https://p80legacy.nl/auto/${clean}`,
      siteName: 'P80 Legacy',
      locale: 'nl_NL',
      type: 'article',
      images: [
        {
          url: imageUrl,
          alt: carTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: carTitle,
      description,
      images: [imageUrl],
    },
  };
}

export default function CarDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
