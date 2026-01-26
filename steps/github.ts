/**
 * Step 9: Upload report to GitHub
 */

import { Octokit } from "octokit";
import { format } from "@std/datetime";
import { resolveSecret } from "../secrets.ts";
import type { PipelineContext } from "../types.ts";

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
    console.error("No content to upload to GitHub");
    return ctx;
  }

  const token = await resolveSecret(tokenEnv);
  if (!token) {
    console.error(`GitHub token not found via: ${tokenEnv}`);
    return ctx;
  }

  const octokit = new Octokit({
    auth: token,
    request: {
      timeout: 30000,
    },
  });
  const dateStr = format(ctx.startOfReport, "yyyy-MM-dd");
  const fileName = `${dateStr}.md`;
  const fullPath = path ? `${path}/${fileName}` : fileName;

  // Support {date} placeholder in branch name
  const resolvedBranch = branch ? branch.replace("{date}", dateStr) : undefined;

  console.error(
    `Uploading report to GitHub: ${owner}/${repo}/${fullPath} (branch: ${
      resolvedBranch || "default"
    })...`,
  );

  try {
    // Ensure branch exists if specified
    if (resolvedBranch && resolvedBranch !== base) {
      try {
        console.error(`Checking if branch ${resolvedBranch} exists...`);
        await octokit.rest.repos.getBranch({
          owner,
          repo,
          branch: resolvedBranch,
        });
      } catch {
        console.error(
          `Branch ${resolvedBranch} not found, creating from ${
            base || "main"
          }...`,
        );
        const { data: ref } = await octokit.rest.git.getRef({
          owner,
          repo,
          ref: `heads/${base || "main"}`,
        });
        await octokit.rest.git.createRef({
          owner,
          repo,
          ref: `refs/heads/${resolvedBranch}`,
          sha: ref.object.sha,
        });
        console.error(`Branch ${resolvedBranch} created.`);
      }
    }

    // Try to get existing file to get its SHA (for update)
    let sha: string | undefined;
    try {
      console.error(`Checking for existing file: ${fullPath}...`);
      const { data } = await octokit.rest.repos.getContent({
        owner,
        repo,
        path: fullPath,
        ref: resolvedBranch || undefined,
      });
      if (!Array.isArray(data)) {
        sha = data.sha;
      }
    } catch (_e) {
      // File doesn't exist yet, which is fine
    }

    console.error(`Creating or updating file contents...`);
    await octokit.rest.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: fullPath,
      message: `chore: add activity report for ${dateStr}`,
      content: btoa(unescape(encodeURIComponent(content))), // Handle UTF-8
      sha,
      branch: resolvedBranch || undefined,
    });

    console.error(`Successfully uploaded report to GitHub.`);

    // Create PR if requested
    if (createPR && resolvedBranch && base && resolvedBranch !== base) {
      console.error(
        `Checking for existing Pull Request for ${resolvedBranch}...`,
      );
      const { data: prs } = await octokit.rest.pulls.list({
        owner,
        repo,
        head: `${owner}:${resolvedBranch}`,
        base: base,
        state: "open",
      });

      if (prs.length === 0) {
        console.error(`Creating Pull Request...`);
        await octokit.rest.pulls.create({
          owner,
          repo,
          title: `Activity Report: ${dateStr}`,
          head: resolvedBranch,
          base: base,
          body: `Auto-generated activity report for ${dateStr}`,
        });
        console.error(`Pull Request created for branch ${resolvedBranch}.`);
      } else {
        console.error(`Pull Request already exists.`);
      }
    }
  } catch (e) {
    console.error(`Failed to upload to GitHub:`, e);
  }

  return ctx;
}
