from fastapi import FastAPI

# Import API routers
from .api.health import router as health_router
from .api.chat import router as chat_router

app = FastAPI(
    title="MantraSetu AI Backend",
    description="Backend API for the MantraSetu AI Assistant.",
    version="1.0.0",
)


@app.get("/", tags=["Health"])
async def root():
    return {
        "status": "success",
        "message": "MantraSetu AI Backend is running.",
        "version": app.version,
    }


# Register routers
# Mount health router under /health to avoid colliding with the root endpoint
app.include_router(health_router, prefix="/health")

# Chat router already defines its own prefix (/chat)
app.include_router(chat_router)