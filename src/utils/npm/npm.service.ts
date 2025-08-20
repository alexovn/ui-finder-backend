/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

@Injectable()
export class NpmService {
  constructor(private readonly httpService: HttpService) {}

  async fetchLibraryNpmData(packageName: string): Promise<any> {
    try {
      const res: any = await lastValueFrom(
        this.httpService.get(
          `https://api.npmjs.org/downloads/point/last-month/${packageName}`,
        ),
      );

      if (!res) {
        return null;
      }

      return res.data;
    } catch (err: any) {
      const axiosError = err as AxiosError;

      if (axiosError.response) {
        console.error(
          'NPM API error:',
          axiosError.response.status,
          axiosError.response.data,
        );
        return null;
      } else if (axiosError.request) {
        console.error('No response from NPM API');
        return null;
      } else {
        console.error('Unexpected error:', axiosError.message);
        return null;
      }
    }
  }
}
