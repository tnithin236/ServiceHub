import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto, CreateServiceDto } from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        services: {
          where: { isActive: true },
          orderBy: { basePricePaise: 'asc' },
        },
        commissionRules: {
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    });
  }

  async getCategoryBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: {
        services: {
          where: { isActive: true },
          orderBy: { basePricePaise: 'asc' },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Category "${slug}" not found`);
    }

    return category;
  }

  createCategory(dto: CreateCategoryDto) {
    return this.prisma.category.create({
      data: dto,
    });
  }

  createService(dto: CreateServiceDto) {
    return this.prisma.service.create({
      data: {
        categoryId: dto.categoryId,
        name: dto.name,
        description: dto.description,
        basePricePaise: dto.basePricePaise,
        unit: dto.unit ?? 'per_visit',
      },
    });
  }
}
