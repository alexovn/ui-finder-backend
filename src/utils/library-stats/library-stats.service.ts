/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { Injectable } from '@nestjs/common';

import { GithubService } from '../github/github.service';
import { NpmService } from '../npm/npm.service';

@Injectable()
export class LibraryStatsService {
  constructor(
    private readonly githubService: GithubService,
    private readonly npmService: NpmService,
  ) {}

  async getLibraryStats(
    githubRepo: string | null | undefined,
    npmPackage: string | null | undefined,
  ) {
    const repo = githubRepo
      ? githubRepo.replace('https://github.com/', '')
      : null;
    const packageName = npmPackage
      ? npmPackage.replace('https://www.npmjs.com/package/', '')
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
