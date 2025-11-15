import { Framework } from '../../filter/interfaces/framework.interface';
import { Feature } from '../../filter/interfaces/feature.interface';
import { Component } from '../../filter/interfaces/component.interface';
import { Category } from '../../filter/interfaces/category.interface';

export interface Library {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  value: string;
  img: string | null;
  url: string | null;
  githubUrl: string | null;
  npmUrl: string | null;
  starsCount: number;
  downloadsCount: number;
  frameworks: Framework[];
  features: Feature[];
  components: Component[];
  category: Category;
  categoryId: number;
}

export interface Libraries {
  data: Library[];
  meta: {
    pagination: {
      page: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface LibrariesTotalCounter {
  data: {
    total: number;
  };
}
