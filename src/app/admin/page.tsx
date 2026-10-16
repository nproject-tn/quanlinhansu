import { prisma } from "@/lib/prisma";
import { getSystemTabConfigs } from "@/lib/tab-config";
import { AdminDashboardClient } from "./admin-dashboard-client";

export default async function AdminDashboardPage() {
  const [userCount, companyCount, subscriptionCount, companies, users, tabConfigs] = await prisma.$transaction([
    prisma.user.count(),
    prisma.company.count(),
    prisma.subscription.count(),
    prisma.company.findMany({
      include: {
        _count: {
          select: { members: true, stores: true, employees: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true, isSuperAdmin: true, createdAt: true },
            },
            companyRole: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
        stores: {
          select: { id: true, name: true, address: true, isActive: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        isSuperAdmin: true,
        createdAt: true,
        companyMemberships: {
          include: {
            company: {
              select: {
                id: true,
                name: true,
                logo: true,
                isActive: true,
                createdAt: true,
                _count: {
                  select: { members: true, stores: true },
                },
              },
            },
            companyRole: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]).then(async ([userCnt, compCnt, subCnt, companyList, userList]) => {
    const tabs = await getSystemTabConfigs();
    return [userCnt, compCnt, subCnt, companyList, userList, tabs] as const;
  });

  return (
    <AdminDashboardClient
      userCount={userCount}
      companyCount={companyCount}
      subscriptionCount={subscriptionCount}
      companies={companies as any}
      users={users as any}
      tabConfigs={tabConfigs}
    />
  );
}
