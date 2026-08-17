import asyncio
import os
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
import ssl

load_dotenv()
DATABASE_URL = os.getenv('DATABASE_URL')

ssl_context = ssl.create_default_context()
ssl_context.check_hostname = False
ssl_context.verify_mode = ssl.CERT_NONE

engine = create_async_engine(
    DATABASE_URL,
    connect_args={
        "ssl": ssl_context,
        "timeout": 30,
        "statement_cache_size": 0,
        "prepared_statement_cache_size": 0,
    },
)

async def setup():
    async with engine.connect() as conn:
        print("1. Creating bucket clothing-images...")
        await conn.execute(text("""
            INSERT INTO storage.buckets (id, name, public)
            VALUES ('clothing-images', 'clothing-images', true)
            ON CONFLICT (id) DO UPDATE SET public = true;
        """))
        await conn.commit()

        print("2. Ensuring storage policies...")
        await conn.execute(text("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Public Access for clothing-images'
                ) THEN
                    CREATE POLICY "Public Access for clothing-images"
                    ON storage.objects FOR ALL
                    USING (bucket_id = 'clothing-images')
                    WITH CHECK (bucket_id = 'clothing-images');
                END IF;
            END $$;
        """))
        await conn.commit()
        print("STORAGE BUCKET AND POLICIES CONFIGURED SUCCESSFULLY!")

asyncio.run(setup())
