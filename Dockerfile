# 1 : Select the base image and the start of the builder stage
FROM node:24-alpine AS builder

# 2 : Setup the work directory
WORKDIR /build

# 3 : Copy the package.json and package-lock.json files to the work directory
COPY package*.json ./

# 4 : Install the dependencies
RUN npm ci

# 5 : Copy the rest of the application code to the work directory
COPY . .

# 6 : Build the application
RUN npm run build

# 7 : move toward the runner stage
FROM node:24-alpine AS runner

# 8 : Setup the work directory
WORKDIR /app

# 9 : Copy the package.json and package-lock.json files to the work directory
COPY package*.json ./

# 10 : Install exact versions from the lock file, skipping dev dependencies
RUN npm ci --omit=dev

# 11 : Copy only the compiled dist folder from the builder stage 
COPY --from=builder /build/dist ./dist

# 12 : Run the app in production mode (a NODE_ENV in your .env file will override this)
ENV NODE_ENV=production

# 13 : Document that the app listens on port 5000 (set PORT=5000 in .env; this line doesn't publish the port by itself)
EXPOSE 5000

# 14 : Run the app as the built-in non-root "node" user, to limit the damage if it's ever compromised
USER node

# 15 : Start the application
CMD ["node", "dist/src/server.js"]