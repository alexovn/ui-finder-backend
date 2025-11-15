/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/restrict-template-expressions */

import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PrismaService } from '../prisma.service';
import { Prisma } from 'generated/prisma/client';
import { LibraryStatsService } from '../utils/library-stats/library-stats.service';

import {
  Library,
  Libraries,
  LibrariesTotalCounter,
} from './interfaces/library.interface';
import { GetLibrariesDto } from './dto/get-libraries.dto';
import { GetLibraryParamsDto } from './dto/get-library.dto';
import { CreateLibraryDto } from './dto/create-library.dto';
import {
  UpdateLibraryDto,
  UpdateLibraryParamsDto,
} from './dto/update-library.dto';
import { RemoveLibraryParamsDto } from './dto/remove-library.dto';

@Injectable()
export class LibraryService implements OnModuleInit {
  BATCH_SIZE: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly libraryStatsService: LibraryStatsService,
  ) {
    this.BATCH_SIZE = 100;
  }

  async onModuleInit() {
    await this.updateLibraryStats();
  }

  async getLibraries(query: GetLibrariesDto): Promise<Libraries> {
    const {
      search,
      page = 1,
      perPage = 50,
      orderBy = 'createdAt',
      orderDir = 'desc',
      categories: _categories,
      frameworks: _frameworks,
      features: _features,
      components: _components,
    } = query;

    const pageNum = Number(page) || 1;
    const perPageNum = Number(perPage) || 50;
    const skip = (pageNum - 1) * perPageNum;

    const normalizeFilter = (data: string | string[] | undefined): string[] => {
      if (Array.isArray(data)) return data;
      if (typeof data === 'string' && data.length > 0) return data.split(',');
      return [];
    };

    const categories = normalizeFilter(_categories);
    const frameworks = normalizeFilter(_frameworks);
    const features = normalizeFilter(_features);
    const components = normalizeFilter(_components);

    const searchQuery = search?.trim() || '';

    const allowedOrderFields = [
      'createdAt',
      'name',
      'starsCount',
      'downloadsCount',
    ];
    const allowedOrderDirs = ['asc', 'desc'];
    const orderField = allowedOrderFields.includes(orderBy)
      ? orderBy
      : 'createdAt';
    const orderDirection = allowedOrderDirs.includes(orderDir.toLowerCase())
      ? orderDir.toLowerCase()
      : 'desc';

    const searchFrag = searchQuery
      ? Prisma.sql`
        ("Library"."name" % ${searchQuery}
         OR EXISTS (SELECT 1 FROM "_FrameworkToLibrary" JOIN "Framework" ON "_FrameworkToLibrary"."A" = "Framework"."id" WHERE "_FrameworkToLibrary"."B" = "Library"."id" AND "Framework"."value" % ${searchQuery})
         OR EXISTS (SELECT 1 FROM "_FeatureToLibrary" JOIN "Feature" ON "_FeatureToLibrary"."A" = "Feature"."id" WHERE "_FeatureToLibrary"."B" = "Library"."id" AND "Feature"."value" % ${searchQuery})
         OR EXISTS (SELECT 1 FROM "_ComponentToLibrary" JOIN "Component" ON "_ComponentToLibrary"."A" = "Component"."id" WHERE "_ComponentToLibrary"."B" = "Library"."id" AND "Component"."value" % ${searchQuery}))`
      : Prisma.sql`TRUE`;

    const joinList = (arr: string[]) =>
      arr.length ? Prisma.join(arr.map((v) => Prisma.sql`${v}`)) : null;

    const categoryFrag = categories.length
      ? Prisma.sql`
          AND "Library"."categoryId" IN (SELECT "id" FROM "Category" WHERE "value" IN (${joinList(categories)}))
          AND (SELECT COUNT(*) FROM "Category" WHERE "id" = "Library"."categoryId" AND "value" IN (${joinList(categories)})) = ${categories.length}
        `
      : Prisma.empty;

    const frameworkFrag = frameworks.length
      ? Prisma.sql`
          AND (SELECT COUNT(*) FROM "_FrameworkToLibrary" JOIN "Framework" ON "_FrameworkToLibrary"."A" = "Framework"."id"
            WHERE "_FrameworkToLibrary"."B" = "Library"."id" AND "Framework"."value" IN (${joinList(frameworks)})) = ${frameworks.length}
        `
      : Prisma.empty;

    const featureFrag = features.length
      ? Prisma.sql`
          AND (SELECT COUNT(*) FROM "_FeatureToLibrary" JOIN "Feature" ON "_FeatureToLibrary"."A" = "Feature"."id"
            WHERE "_FeatureToLibrary"."B" = "Library"."id" AND "Feature"."value" IN (${joinList(features)})) = ${features.length}
        `
      : Prisma.empty;

    const componentFrag = components.length
      ? Prisma.sql`
          AND (SELECT COUNT(*) FROM "_ComponentToLibrary" JOIN "Component" ON "_ComponentToLibrary"."A" = "Component"."id"
            WHERE "_ComponentToLibrary"."B" = "Library"."id" AND "Component"."value" IN (${joinList(components)})) = ${components.length}
        `
      : Prisma.empty;

    let orderFrag: Prisma.Sql;
    const orderKey = `${orderField}:${orderDirection}`;
    switch (orderKey) {
      case 'createdAt:asc':
        orderFrag = Prisma.sql`ORDER BY "Library"."createdAt" ASC`;
        break;
      case 'createdAt:desc':
        orderFrag = Prisma.sql`ORDER BY "Library"."createdAt" DESC`;
        break;
      case 'name:asc':
        orderFrag = Prisma.sql`ORDER BY "Library"."name" ASC`;
        break;
      case 'name:desc':
        orderFrag = Prisma.sql`ORDER BY "Library"."name" DESC`;
        break;
      case 'starsCount:asc':
        orderFrag = Prisma.sql`ORDER BY "Library"."starsCount" ASC`;
        break;
      case 'starsCount:desc':
        orderFrag = Prisma.sql`ORDER BY "Library"."starsCount" DESC`;
        break;
      case 'downloadsCount:asc':
        orderFrag = Prisma.sql`ORDER BY "Library"."downloadsCount" ASC`;
        break;
      default:
        orderFrag = Prisma.sql`ORDER BY "Library"."downloadsCount" DESC`;
    }

    const libraries: Library[] = await this.prisma.$queryRaw(
      Prisma.sql`
      SELECT "Library".*,
            similarity("Library"."name", COALESCE(${searchQuery}, '')) AS "nameSimilarity",
            jsonb_build_object('id', "Category"."id", 'name', "Category"."name", 'value', "Category"."value") AS "category",
            COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id', "Framework"."id", 'name', "Framework"."name", 'value', "Framework"."value")) 
            FILTER (WHERE "Framework"."id" IS NOT NULL), '[]') AS "frameworks",
            COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id', "Feature"."id", 'name', "Feature"."name", 'value', "Feature"."value")) 
            FILTER (WHERE "Feature"."id" IS NOT NULL), '[]') AS "features",
            COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id', "Component"."id", 'name', "Component"."name", 'value', "Component"."value")) 
            FILTER (WHERE "Component"."id" IS NOT NULL), '[]') AS "components"
      FROM "Library"
      LEFT JOIN "Category" ON "Library"."categoryId" = "Category"."id"
      LEFT JOIN "_FrameworkToLibrary" ON "Library"."id" = "_FrameworkToLibrary"."B"
      LEFT JOIN "Framework" ON "_FrameworkToLibrary"."A" = "Framework"."id"
      LEFT JOIN "_FeatureToLibrary" ON "Library"."id" = "_FeatureToLibrary"."B"
      LEFT JOIN "Feature" ON "_FeatureToLibrary"."A" = "Feature"."id"
      LEFT JOIN "_ComponentToLibrary" ON "Library"."id" = "_ComponentToLibrary"."B"
      LEFT JOIN "Component" ON "_ComponentToLibrary"."A" = "Component"."id"
      WHERE ${searchFrag}
      ${categoryFrag}
      ${frameworkFrag}
      ${featureFrag}
      ${componentFrag}
      GROUP BY "Library"."id", "Category"."id"
      ${orderFrag}${searchQuery ? Prisma.sql`, "nameSimilarity" DESC` : Prisma.empty}
      LIMIT ${perPageNum} OFFSET ${skip};
      `,
    );

    const totalResult: any = await this.prisma.$queryRaw(
      Prisma.sql`
      SELECT COUNT(*) AS total FROM "Library"
      WHERE ${searchFrag}
      ${categoryFrag}
      ${frameworkFrag}
      ${featureFrag}
      ${componentFrag};
      `,
    );

    const total = Number(totalResult[0]?.total || 0);
    const totalPages = Math.ceil(total / perPageNum);

    return {
      data: libraries,
      meta: {
        pagination: {
          page,
          total,
          totalPages,
        },
      },
    };
  }

  async getLibrariesTotalCounter(): Promise<LibrariesTotalCounter> {
    const libraries = await this.prisma.library.findMany();
    return {
      data: {
        total: libraries.length,
      },
    };
  }

  async getLibrary(params: GetLibraryParamsDto): Promise<Library | null> {
    const { id } = params;

    return await this.prisma.library.findUnique({
      where: {
        id,
      },
      include: {
        category: true,
        frameworks: true,
        features: true,
        components: true,
      },
    });
  }

  async createLibrary(body: CreateLibraryDto): Promise<Library> {
    const existingLibrary = await this.prisma.library.findFirst({
      where: {
        value: body.value,
      },
    });

    if (existingLibrary) {
      throw new BadRequestException({
        message: `Library with value ${body.value} already exists.`,
      });
    }

    const categoryExists = await this.prisma.category.findUnique({
      where: { value: body.category },
    });

    if (!categoryExists) {
      throw new BadRequestException({
        message: `Category with ID ${body.category} does not exist`,
      });
    }

    const [existingFrameworks, existingFeatures, existingComponents] =
      await Promise.all([
        this.prisma.framework.findMany({
          where: { value: { in: body.frameworks || [] } },
        }),
        this.prisma.feature.findMany({
          where: { value: { in: body.features || [] } },
        }),
        this.prisma.component.findMany({
          where: { value: { in: body.components || [] } },
        }),
      ]);

    if (
      !existingFrameworks.some((framework) =>
        body.frameworks.includes(framework.value),
      )
    ) {
      throw new BadRequestException({
        message: `Wrong frameworks array: ${body.frameworks}.`,
      });
    }
    if (
      !existingFeatures.some((feature) => body.features.includes(feature.value))
    ) {
      throw new BadRequestException({
        message: `Wrong features array: ${body.features}.`,
      });
    }
    if (
      !existingComponents.some((component) =>
        body.components.includes(component.value),
      )
    ) {
      throw new BadRequestException({
        message: `Wrong components array: ${body.components}.`,
      });
    }

    const { githubRepoData, npmPackageData } =
      await this.libraryStatsService.getLibraryStats(
        body.githubUrl,
        body.npmUrl,
      );

    const library: Library = await this.prisma.library.create({
      data: {
        name: body.name,
        value: body.value,
        img: body.img || null,
        url: body.url || null,
        githubUrl: body.githubUrl || null,
        npmUrl: body.npmUrl || null,
        starsCount: githubRepoData?.stargazers_count || 0,
        downloadsCount: npmPackageData?.downloads || 0,
        description: githubRepoData?.description || null,
        disabled: githubRepoData?.disabled || false,
        archived: githubRepoData?.archived || false,
        githubUpdatedAt: githubRepoData?.updated_at || null,
        category: {
          connect: {
            id: categoryExists.id,
          },
        },
        frameworks: {
          connect: existingFrameworks.map((framework) => ({
            id: framework.id,
          })),
        },
        features: {
          connect: existingFeatures.map((feature) => ({ id: feature.id })),
        },
        components: {
          connect: existingComponents.map((component) => ({
            id: component.id,
          })),
        },
      },
      include: {
        category: true,
        frameworks: true,
        features: true,
        components: true,
      },
    });

    return library;
  }

  async updateLibrary(
    params: UpdateLibraryParamsDto,
    body: UpdateLibraryDto,
  ): Promise<Library> {
    const { id } = params;

    const existingLibrary = await this.prisma.library.findUnique({
      where: {
        id,
      },
    });

    if (!existingLibrary) {
      throw new BadRequestException({
        message: `Library with ID ${id} does not exist.`,
      });
    }

    let categoryExists;
    if (body.category) {
      categoryExists = await this.prisma.category.findUnique({
        where: { value: body.category },
      });

      if (!categoryExists) {
        throw new BadRequestException({
          message: `Category with ID ${body.category} does not exist.`,
        });
      }
    }

    const existingFrameworks = body.frameworks
      ? await this.prisma.framework.findMany({
          where: { value: { in: body.frameworks } },
        })
      : [];

    const existingFeatures = body.features
      ? await this.prisma.feature.findMany({
          where: { value: { in: body.features } },
        })
      : [];

    const existingComponents = body.components
      ? await this.prisma.component.findMany({
          where: { value: { in: body.components } },
        })
      : [];

    const { githubRepoData, npmPackageData } =
      await this.libraryStatsService.getLibraryStats(
        body.githubUrl,
        body.npmUrl,
      );

    const updateData = {
      name: body.name || undefined,
      value: body.value || undefined,
      img: body.img || undefined,
      url: body.url || undefined,
      githubUrl: body.githubUrl || undefined,
      npmUrl: body.npmUrl || undefined,
      starsCount: githubRepoData?.stargazers_count || undefined,
      downloadsCount: npmPackageData?.downloads || undefined,
      description: githubRepoData?.description || undefined,
      disabled: githubRepoData?.disabled || undefined,
      archived: githubRepoData?.archived || undefined,
      githubUpdatedAt: githubRepoData?.updated_at || undefined,
      category: categoryExists
        ? { connect: { id: categoryExists.id } }
        : undefined,
      frameworks: existingFrameworks.length
        ? { set: existingFrameworks.map((f) => ({ id: f.id })) }
        : undefined,
      features: existingFeatures.length
        ? { set: existingFeatures.map((f) => ({ id: f.id })) }
        : undefined,
      components: existingComponents.length
        ? { set: existingComponents.map((c) => ({ id: c.id })) }
        : undefined,
    };

    const library: Library = await this.prisma.library.update({
      where: {
        id,
      },
      data: updateData,
      include: {
        category: true,
        frameworks: true,
        features: true,
        components: true,
      },
    });

    return library;
  }

  async removeLibrary(params: RemoveLibraryParamsDto): Promise<Library> {
    const { id } = params;

    const existingLibrary = await this.prisma.library.findFirst({
      where: {
        id,
      },
    });

    if (!existingLibrary) {
      throw new BadRequestException({
        message: `Library with id ${id} does not exist.`,
      });
    }

    return await this.prisma.library.delete({
      where: {
        id,
      },
      include: {
        category: true,
        frameworks: true,
        features: true,
        components: true,
      },
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async updateLibraryStats() {
    let page = 0;

    while (true) {
      const libraries = await this.prisma.library.findMany({
        skip: page * this.BATCH_SIZE,
        take: this.BATCH_SIZE,
        select: {
          id: true,
          githubUrl: true,
          npmUrl: true,
        },
      });

      if (libraries.length === 0) break;

      const requests = libraries.map(async (library) => {
        const { githubRepoData, npmPackageData } =
          await this.libraryStatsService.getLibraryStats(
            library.githubUrl,
            library.npmUrl,
          );

        return await this.prisma.library.update({
          where: { id: library.id },
          data: {
            starsCount: githubRepoData?.stargazers_count || 0,
            downloadsCount: npmPackageData?.downloads || 0,
            disabled: githubRepoData?.disabled || false,
            archived: githubRepoData?.archived || false,
            description: githubRepoData?.description || null,
            githubUpdatedAt: githubRepoData?.updated_at || null,
          },
        });
      });

      await Promise.all(requests);
      page++;
    }
  }
}
