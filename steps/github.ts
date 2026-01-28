/**
 * Step 9: Upload report to GitHub
 */

import { Octokit } from "octokit";
import { format } from "@std/datetime";
import { resolveSecret } from "../secrets.ts";
import type { PipelineContext } from "../types.ts";
import { logger } from "../utils/logger.ts";

const GITHUB_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_BASE_BRANCH = "main";

interface GitHubUploadParams {
  octokit: Octokit;
  owner: string;
  repo: string;
  fullPath: string;
  content: string;
  dateStr: string;
  branch?: string;
}

async function ensureBranchExists(
  octokit: Octokit,
  owner: string,
  repo: string,
  branch: string,
  base: string,
): Promise<void> {
  logger.info(`Checking if branch ${branch} exists...`);
  try {
    await octokit.rest.repos.getBranch({ owner, repo, branch });
  } catch {
    logger.info(`Branch ${branch} not found, creating from ${base}...`);
    const { data: ref } = await octokit.rest.git.getRef({
      owner,
      repo,
      ref: `heads/${base}`,
    });
    await octokit.rest.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branch}`,
      sha: ref.object.sha,
    });
    logger.info(`Branch ${branch} created.`);
  }
}

async function getFileSha(
  octokit: Octokit,
  owner: string,
  repo: string,
  path: string,
  branch?: string,
): Promise<string | undefined> {
  try {
    logger.info(`Checking for existing file: ${path}...`);
    const { data } = await octokit.rest.repos.getContent({
      owner,
      repo,
      path,
      ref: branch,
    });
    return !Array.isArray(data) ? data.sha : undefined;
  } catch {
    return undefined;
  }
}

async function uploadFile(params: GitHubUploadParams): Promise<void> {
  const { octokit, owner, repo, fullPath, content, dateStr, branch } = params;
  const sha = await getFileSha(octokit, owner, repo, fullPath, branch);

  logger.info(`Creating or updating file contents...`);
  await octokit.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path: fullPath,
    message: `chore: add activity report for ${dateStr}`,
    content: btoa(unescape(encodeURIComponent(content))),
    sha,
    branch,
  });

  logger.info(`Successfully uploaded report to GitHub.`);
}

async function createPullRequestIfNeeded(
  octokit: Octokit,
  owner: string,
  repo: string,
  branch: string,
  base: string,
  dateStr: string,
): Promise<void> {
  logger.info(`Checking for existing Pull Request for ${branch}...`);
  const { data: prs } = await octokit.rest.pulls.list({
    owner,
    repo,
    head: `${owner}:${branch}`,
    base: base,
    state: "open",
  });

  if (prs.length === 0) {
    logger.info(`Creating Pull Request...`);
    await octokit.rest.pulls.create({
      owner,
      repo,
      title: `Activity Report: ${dateStr}`,
      head: branch,
      base: base,
      body: `Auto-generated activity report for ${dateStr}`,
    });
    logger.info(`Pull Request created for branch ${branch}.`);
  } else {
    logger.info(`Pull Request already exists.`);
  }
}

export async function uploadToGitHub(
  ctx: PipelineContext,
): Promise<PipelineContext> {
  const { enabled, owner, repo, path, tokenEnv, branch, base, createPR } =
    ctx.config.steps.github;

  if (!enabled) {
    return ctx;
  }

  const content = ctx.aiContent || ctx.outputContent;
  if (!content) {
    logger.error("No content to upload to GitHub");
    return ctx;
  }

  const token = await resolveSecret(tokenEnv);
  if (!token) {
    logger.error(`GitHub token not found via: ${tokenEnv}`);
    return ctx;
  }

  const octokit = new Octokit({
    auth: token,
    request: {
      timeout: GITHUB_REQUEST_TIMEOUT_MS,
    },
  });

  const dateStr = format(ctx.startOfReport, "yyyy-MM-dd");
  const fileName = `${dateStr}.md`;
  const fullPath = path ? `${path}/${fileName}` : fileName;
  const resolvedBranch = branch ? branch.replace("{date}", dateStr) : undefined;
  const baseBranch = base || DEFAULT_BASE_BRANCH;

  logger.info(
    `Uploading report to GitHub: ${owner}/${repo}/${fullPath} (branch: ${
      resolvedBranch || "default"
    })...`,
  );

  try {
    if (resolvedBranch && resolvedBranch !== baseBranch) {
      await ensureBranchExists(
        octokit,
        owner,
        repo,
        resolvedBranch,
        baseBranch,
      );
    }

    await uploadFile({
      octokit,
      owner,
      repo,
      fullPath,
      content,
      dateStr,
      branch: resolvedBranch || undefined,
    });

    if (createPR && resolvedBranch && resolvedBranch !== baseBranch) {
      await createPullRequestIfNeeded(
        octokit,
        owner,
        repo,
        resolvedBranch,
        baseBranch,
        dateStr,
      );
    }
  } catch (e) {
    logger.error(`Failed to upload to GitHub: ${e}`);
  }

  return ctx;
}
