# One image for the platform and every game in games.ts.
FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build

FROM node:22-alpine
WORKDIR /app
# The commit being released; /health reports it so a deploy can be verified from outside.
ARG RELEASE_SHA=
ENV NODE_ENV=production PORT=3390 DATA_DIR=/data RELEASE_SHA=$RELEASE_SHA
COPY --from=build /app/package.json /app/package-lock.json /app/games.ts ./
# The server runs the TypeScript directly; games share rule files (src/…) with their clients.
COPY --from=build /app/platform ./platform
COPY --from=build /app/games ./games
RUN npm ci --omit=dev
VOLUME /data
EXPOSE 3390
CMD ["node", "--disable-warning=ExperimentalWarning", "platform/server/main.ts"]
