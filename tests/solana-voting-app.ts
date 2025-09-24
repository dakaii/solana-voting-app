import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaVotingApp } from "../target/types/solana_voting_app";
import { SystemProgram } from "@solana/web3.js";
import { assert } from "chai";

describe("solana-voting-app", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SolanaVotingApp as Program<SolanaVotingApp>;

  it("Initializes a poll with candidates", async () => {
    const poll = anchor.web3.Keypair.generate();
    const candidates = ["Alice", "Bob", "Charlie"];
    
    await program.methods
      .initializePoll(candidates)
      .accounts({
        poll: poll.publicKey,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poll])
      .rpc();

    const pollAccount = await program.account.poll.fetch(poll.publicKey);
    
    console.log("Poll created with candidates:", pollAccount.candidates);
    console.log("Initial votes:", pollAccount.votes);
    
    assert.deepEqual(pollAccount.candidates, candidates);
    assert.deepEqual(pollAccount.votes.map(v => v.toNumber()), [0, 0, 0]);
    assert.deepEqual(pollAccount.authority.toBase58(), provider.wallet.publicKey.toBase58());
  });

  it("Allows a user to cast a vote", async () => {
    const poll = anchor.web3.Keypair.generate();
    const candidates = ["Alice", "Bob", "Charlie"];
    
    await program.methods
      .initializePoll(candidates)
      .accounts({
        poll: poll.publicKey,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poll])
      .rpc();

    await program.methods
      .vote(new anchor.BN(1))
      .accounts({
        poll: poll.publicKey,
        voter: provider.wallet.publicKey,
      })
      .rpc();

    const pollAccount = await program.account.poll.fetch(poll.publicKey);
    console.log("Votes after voting for Bob:", pollAccount.votes.map(v => v.toNumber()));
    
    assert.equal(pollAccount.votes[1].toNumber(), 1);
    assert.equal(pollAccount.votes[0].toNumber(), 0);
    assert.equal(pollAccount.votes[2].toNumber(), 0);
    assert.equal(pollAccount.voters.length, 1);
    assert.equal(pollAccount.voters[0].toBase58(), provider.wallet.publicKey.toBase58());
  });

  it("Prevents double voting from the same user", async () => {
    const poll = anchor.web3.Keypair.generate();
    const candidates = ["Alice", "Bob", "Charlie"];
    
    await program.methods
      .initializePoll(candidates)
      .accounts({
        poll: poll.publicKey,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poll])
      .rpc();

    await program.methods
      .vote(new anchor.BN(0))
      .accounts({
        poll: poll.publicKey,
        voter: provider.wallet.publicKey,
      })
      .rpc();

    try {
      await program.methods
        .vote(new anchor.BN(1))
        .accounts({
          poll: poll.publicKey,
          voter: provider.wallet.publicKey,
        })
        .rpc();
      assert.fail("Should have thrown an error for double voting");
    } catch (error) {
      assert.include(error.toString(), "AlreadyVoted");
      console.log("Successfully prevented double voting");
    }
  });

  it("Rejects votes for invalid candidate index", async () => {
    const poll = anchor.web3.Keypair.generate();
    const candidates = ["Alice", "Bob", "Charlie"];
    
    await program.methods
      .initializePoll(candidates)
      .accounts({
        poll: poll.publicKey,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poll])
      .rpc();

    try {
      await program.methods
        .vote(new anchor.BN(5))
        .accounts({
          poll: poll.publicKey,
          voter: provider.wallet.publicKey,
        })
        .rpc();
      assert.fail("Should have thrown an error for invalid candidate index");
    } catch (error) {
      assert.include(error.toString(), "InvalidCandidate");
      console.log("Successfully rejected invalid candidate index");
    }
  });

  it("Retrieves vote counts", async () => {
    const poll = anchor.web3.Keypair.generate();
    const candidates = ["Alice", "Bob", "Charlie"];
    
    await program.methods
      .initializePoll(candidates)
      .accounts({
        poll: poll.publicKey,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poll])
      .rpc();

    const voter1 = anchor.web3.Keypair.generate();
    const voter2 = anchor.web3.Keypair.generate();
    
    await provider.connection.requestAirdrop(
      voter1.publicKey,
      anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.requestAirdrop(
      voter2.publicKey,
      anchor.web3.LAMPORTS_PER_SOL
    );
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await program.methods
      .vote(new anchor.BN(0))
      .accounts({
        poll: poll.publicKey,
        voter: voter1.publicKey,
      })
      .signers([voter1])
      .rpc();
    
    await program.methods
      .vote(new anchor.BN(1))
      .accounts({
        poll: poll.publicKey,
        voter: voter2.publicKey,
      })
      .signers([voter2])
      .rpc();

    const pollAccount = await program.account.poll.fetch(poll.publicKey);
    console.log("Final vote distribution:");
    candidates.forEach((candidate, index) => {
      console.log(`  ${candidate}: ${pollAccount.votes[index].toNumber()} votes`);
    });
    
    assert.equal(pollAccount.votes[0].toNumber(), 1);
    assert.equal(pollAccount.votes[1].toNumber(), 1);
    assert.equal(pollAccount.votes[2].toNumber(), 0);
  });
});