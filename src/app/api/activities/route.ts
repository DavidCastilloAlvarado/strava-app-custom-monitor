import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const activities = await prisma.stravaActivity.findMany({
      where: {
        startDate: {
          gte: sixMonthsAgo,
        },
      },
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
