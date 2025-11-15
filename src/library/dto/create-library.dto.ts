import { IsOptional } from 'class-validator';

export class CreateLibraryDto {
  name: string;

  value: string;

  @IsOptional()
  img?: string;

  @IsOptional()
  url?: string;

  category: string;

  frameworks: string[];

  features: string[];

  components: string[];

  @IsOptional()
  githubUrl?: string;

  @IsOptional()
  npmUrl?: string;
}
