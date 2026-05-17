# How to Run

## Requirements

Install Docker Desktop and make sure it is running before starting the project.

## Start the app
From the repository root, run:
```bash
docker compose up --build
```
If your Docker installation uses the older Compose command, run:
```bash
docker-compose up --build
```
The first run can take a few minutes because Docker needs to download images and install dependencies.

## Open the app
Once the containers are running, open:

Frontend: http://localhost:8081
API docs: http://localhost:8000/api/docs

## Stop the app 
Press Ctrl + C, then run:
```bash
docker compose down
```
