import { IsUUID } from 'class-validator';

export class RemoveLibraryParamsDto {
  @IsUUID()
  id: string;
}
