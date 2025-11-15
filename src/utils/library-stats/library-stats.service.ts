import { Injectable } from '@nestjs/common';
import { Endpoints } from '@octokit/types';

import { GithubService } from '../github/github.service';
import { NpmService } from '../npm/npm.service';
import { GetPackageResponse } from '../npm/interfaces/npm.interface';

type GetRepoResponse = Endpoints['GET /repos/{owner}/{repo}']['response'];

@Injectable()
export class LibraryStatsService {
  constructor(
    private readonly githubService: GithubService,
    private readonly npmService: NpmService,
  ) {}

  async getLibraryStats(
    githubUrl: string | null | undefined,
    npmUrl: string | null | undefined,
  ): Promise<{
    githubRepoData: GetRepoResponse['data'] | null | undefined;
    npmPackageData: GetPackageResponse | null | undefined;
  }> {
    const repo = githubUrl
      ? githubUrl.replace('https://github.com/', '')
      : null;
    const packageName = npmUrl
      ? npmUrl.replace('https://www.npmjs.com/package/', '')
      : null;

    const [githubRepoData, npmPackageData] = await Promise.all([
      repo ? this.githubService.fetchLibraryGithubData(repo) : null,
      packageName ? this.npmService.fetchLibraryNpmData(packageName) : null,
    ]);

    return {
      githubRepoData,
      npmPackageData,
    };
  }
}
