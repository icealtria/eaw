/**
 * Step 9: Upload report to GitHub
 */

import { Octokit } from "octokit";
import { format } from "@std/datetime";
import type { PipelineContext } from "../types.ts";

export async function uploadToGitHub(ctx: PipelineContext): Promise<PipelineContext> {
    const { enabled, owner, repo, path, tokenEnv } = ctx.config.steps.github;

    if (!enabled) {
        return ctx;
    }

    const content = ctx.aiContent || ctx.outputContent;
    if (!content) {
        console.error("No content to upload to GitHub");
        return ctx;
    }

    const token = Deno.env.get(tokenEnv);
    if (!token) {
        console.error(`GitHub token not found in environment variable: ${tokenEnv}`);
        return ctx;
    }

    const octokit = new Octokit({ auth: token });
    const dateStr = format(ctx.startOfReport, "yyyy-MM-dd");
    const fileName = `${dateStr}.md`;
    const fullPath = path ? `${path}/${fileName}` : fileName;

    console.error(`Uploading report to GitHub: ${owner}/${repo}/${fullPath}...`);

    try {
        // Try to get existing file to get its SHA (for update)
        let sha: string | undefined;
        try {
            const { data } = await octokit.rest.repos.getContent({
                owner,
                repo,
                path: fullPath,
            });
            if (!Array.isArray(data)) {
                sha = data.sha;
            }
        } catch (_e) {
            // File doesn't exist yet, which is fine
        }

        await octokit.rest.repos.createOrUpdateFileContents({
            owner,
            repo,
            path: fullPath,
            message: `chore: add activity report for ${dateStr}`,
            content: btoa(unescape(encodeURIComponent(content))), // Handle UTF-8
            sha,
        });

        console.error(`Successfully uploaded report to GitHub.`);
    } catch (e) {
        console.error(`Failed to upload to GitHub:`, e);
    }

    return ctx;
}
