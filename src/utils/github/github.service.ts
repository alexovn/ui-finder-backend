/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GithubService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async fetchLibraryGithubData(repo: string): Promise<any> {
    try {
      const res: any = await lastValueFrom(
        this.httpService.get(`https://api.github.com/repos/${repo}`, {
          headers: {
            Authorization: `token ${this.configService.get('GITHUB_TOKEN')}`,
          },
        }),
      );

      if (!res) {
        return null;
      }

      return res.data;
    } catch (err: any) {
      const axiosError = err as AxiosError;

      if (axiosError.response) {
        console.error(
          'GitHub API error:',
          axiosError.response.status,
          axiosError.response.data,
        );
        return null;
      } else if (axiosError.request) {
        console.error('No response from GitHub API');
        return null;
      } else {
        console.error('Unexpected error:', axiosError.message);
        return null;
      }
    }
  }
}
