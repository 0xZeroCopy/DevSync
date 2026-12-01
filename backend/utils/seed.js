const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Project = require("../models/Project");
const File = require("../models/File");
const { extractSymbolsFromFile } = require("./starterFiles");

/**
 * Seed a public sample repository and demo developer accounts only when the database is empty.
 */
async function seedIfEmpty() {
  const userCount = await User.countDocuments();
  const projectCount = await Project.countDocuments();
  if (userCount > 0 || projectCount > 0) return;

  const demoPasswordHash = await bcrypt.hash("devsync123", 10);

  const [trisha, tanmay] = await User.create([
    {
      name: "Trisha",
      username: "trisha_core",
      email: "trisha@devsync.io",
      passwordHash: demoPasswordHash,
      role: "Lead Backend",
      avatarColor: "#6366F1",
      authProvider: "email",
    },
    {
      name: "Tanmay",
      username: "tanmay_r",
      email: "tanmay@devsync.io",
      passwordHash: demoPasswordHash,
      role: "Platform Engineer",
      avatarColor: "#22C55E",
      authProvider: "email",
    },
  ]);

  const gatewayProject = await Project.create({
    name: "auth-gateway",
    slug: "auth-gateway",
    description: "OAuth2 & JWT Token validation gateway with distributed Redis caching",
    language: "TypeScript",
    visibility: "public",
    defaultBranch: "main",
    ownerId: trisha._id,
    ownerName: trisha.name,
    ownerUsername: trisha.username,
    collaborators: [
      {
        userId: trisha._id,
        name: trisha.name,
        username: trisha.username,
        email: trisha.email,
        role: "Owner",
        avatarColor: trisha.avatarColor,
      },
      {
        userId: tanmay._id,
        name: tanmay.name,
        username: tanmay.username,
        email: tanmay.email,
        role: "Editor",
        avatarColor: tanmay.avatarColor,
      },
    ],
    stars: 8,
  });

  const gatewayCode = `import { Request, Response } from "express";

export class ApiGateway {
  public async handleRequest(req: Request, res: Response): Promise<void> {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing Authorization header" });
      return;
    }
    res.status(200).json({ status: "dispatched" });
  }
}
`;
  const readmeCode = `# auth-gateway\n\nDistributed OAuth2 & JWT Token validation gateway.\n`;

  await File.create([
    {
      projectId: gatewayProject._id,
      filePath: "src/gateway.ts",
      language: "typescript",
      code: gatewayCode,
      symbols: extractSymbolsFromFile("src/gateway.ts", gatewayCode, "typescript"),
      updatedBy: trisha._id,
    },
    {
      projectId: gatewayProject._id,
      filePath: "README.md",
      language: "markdown",
      code: readmeCode,
      symbols: extractSymbolsFromFile("README.md", readmeCode, "markdown"),
      updatedBy: trisha._id,
    },
  ]);
}

module.exports = { seedIfEmpty };
