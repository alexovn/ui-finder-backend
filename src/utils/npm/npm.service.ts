import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { AxiosError, AxiosResponse } from 'axios';

interface GetPackageResponse {
  downloads: number;
  start: string;
  end: string;
  package: string;
}

@Injectable()
export class NpmService {
  constructor(private readonly httpService: HttpService) {}

  async fetchLibraryNpmData(
    packageName: string,
  ): Promise<GetPackageResponse | undefined> {
    try {
      const res = await lastValueFrom<AxiosResponse<GetPackageResponse>>(
        this.httpService.get(
          `https://api.npmjs.org/downloads/point/last-month/${packageName}`,
        ),
      );

      if (!res) {
        return;
      }

      return res.data;
    } catch (err: unknown) {
      const axiosError = err as AxiosError;

      if (axiosError.response) {
        console.error(
          'NPM API error:',
          axiosError.response.status,
          axiosError.response.data,
        );
        return;
      } else if (axiosError.request) {
        console.error('No response from NPM API');
        return;
      } else {
        console.error('Unexpected error:', axiosError.message);
        return;
      }
    }
  }
}
