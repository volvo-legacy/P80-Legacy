import { NextResponse } from 'next/server';
import { cleanKenteken } from '@/utils/kenteken';
import {
  getAndSyncPlateApkHistory,
  type RdwApkInspectionItem,
} from '@/lib/apkArchive';

export type { RdwApkInspectionItem };

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kenteken: string }> }
) {
  const { kenteken } = await params;
  const clean = cleanKenteken(kenteken);

  if (!clean || clean.length < 4 || clean.length > 8) {
    return NextResponse.json({ inspections: [] });
  }

  try {
    const inspections = await getAndSyncPlateApkHistory(clean);
    return NextResponse.json({ inspections });
  } catch {
    return NextResponse.json({ inspections: [] });
  }
}
