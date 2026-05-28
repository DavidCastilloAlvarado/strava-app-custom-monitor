import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: Record<string, unknown> = {};

    if (type) {
      where.trainingType = type;
    }

    if (from || to) {
      where.startDate = {};
      if (from) {
        (where.startDate as Record<string, unknown>).gte = new Date(from);
      }
      if (to) {
        (where.startDate as Record<string, unknown>).lte = new Date(to);
      }
    }

    const activities = await prisma.stravaActivity.findMany({
      where,
      orderBy: {
        startDate: "desc",
      },
      select: {
        id: true,
        stravaId: true,
        name: true,
        type: true,
        subtype: true,
        distance: true,
        duration: true,
        movingTime: true,
        totalElevation: true,
        averageSpeed: true,
        maxSpeed: true,
        averagePace: true,
        maxHeartRate: true,
        averageHeartRate: true,
        calories: true,
        startDate: true,
        timezone: true,
        description: true,
        trainingType: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      activities: activities.map((a: { stravaId: bigint; [key: string]: unknown }) => ({
        ...a,
        stravaId: Number(a.stravaId),
      })),
    });
  } catch (error) {
    console.error("Error fetching activities:", error);
    return NextResponse.json(
      { error: "Error al obtener actividades" },
      { status: 500 }
    );
  }
}
