/* eslint-disable @typescript-eslint/no-redundant-type-constituents */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Octokit } from '@octokit/rest';
import { Endpoints } from '@octokit/types';

const { Octokit: OctokitClass } = require('@octokit/rest');

type GetRepoResponse = Endpoints['GET /repos/{owner}/{repo}']['response'];

@Injectable()
export class GithubService {
  private octokit: Octokit;

  constructor(private readonly configService: ConfigService) {
    this.octokit = new OctokitClass({
      auth: this.configService.get('GITHUB_TOKEN'),
      log: {
        debug: () => {},
        info: () => {},
        warn: console.warn,
        error: console.error,
      },
    });
  }

  async fetchLibraryGithubData(
    repoStr: string,
  ): Promise<GetRepoResponse['data'] | undefined> {
    const [owner, repo] = repoStr.split('/');
    const { data } = await this.octokit.repos.get({ owner, repo });
    return data;
  }
}
