FROM node:22-alpine

# Install FFmpeg and FFprobe in alpine container
RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN npm run build

EXPOSE 5000

CMD ["npm", "run", "start:api"]
